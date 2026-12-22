import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { flattenStoredNodes, nameOf, type PlayableStory } from '../../src/index'
import { playThrough, type PageSeen } from './candlewickAutoplay'
import { candlewick, candlewickInFrench } from './candlewickStory'

/** The words a language of the sample writes about a fight's end, and the kinds of foe by the names its cards and lines give them. */
interface FightWords {
    /** The line saying a foe is beaten, its name in the first group. */
    beaten: RegExp
    /** The lines closing a fight won, by the kind of foe they speak of: a common foe's, one of three in turn. */
    endings: Readonly<Record<string, readonly string[]>>
    /** Each kind by its name on the cards and in the lines, a letter after it when several stand in the row. */
    kinds: Readonly<Record<string, string>>
}

const ENGLISH: FightWords = {
    beaten: /^(.+) is beaten\.$/u,
    endings: {
        Mother: ['The Moth Mother folds her wings'],
        Warden: ['The Warden\'s wicks go out'],
        Rat: ['The rat squeals', 'The rat scrambles off', 'The rat gives up'],
        Moth: ['The moth drops to the floor', 'The moth spirals down', 'The moth flutters against'],
        Sprite: ['The soot sprite puffs apart', 'The soot sprite sneezes', 'The soot sprite\'s ember eyes'],
        Bat: ['The ember bat fizzles out', 'The ember bat flutters down', 'The ember bat bursts'],
        Beetle: ['The beetle rolls onto its back', 'The beetle\'s shell cracks', 'The beetle tucks in'],
        Grub: ['The grub curls up', 'The grub sighs', 'The grub flops'],
        Wick: ['The will-o\'-wick shrinks', 'The will-o\'-wick gutters', 'The will-o\'-wick blows itself out'],
    },
    kinds: {
        'Moth Mother': 'Mother', Warden: 'Warden', Rat: 'Rat', Moth: 'Moth', Sprite: 'Sprite', Bat: 'Bat', Beetle: 'Beetle', Grub: 'Grub',
        'Will-o\'-wick': 'Wick',
    },
}

const FRENCH: FightWords = {
    beaten: /^Et voilà (.+) vaincue?\.$/u,
    endings: {
        Mother: ['La Mère-Teigne replie ses ailes'],
        Warden: ['Les mèches du Gardien s’éteignent'],
        Rat: ['Le rat couine', 'Le rat détale', 'Le rat renonce'],
        Moth: ['La teigne tombe au sol', 'La teigne descend en spirale', 'La teigne se cogne'],
        Sprite: ['Le lutin de suie se dissipe', 'Le lutin de suie éternue', 'Les yeux de braise du lutin'],
        Bat: ['La chauve-souris de braise grésille', 'La chauve-souris de braise retombe', 'La chauve-souris de braise éclate'],
        Beetle: ['Le scarabée roule sur le dos', 'La carapace du scarabée', 'Le scarabée replie'],
        Grub: ['La larve se roule', 'La larve soupire', 'La larve bascule'],
        Wick: ['Le feu follet rétrécit', 'Le feu follet vacille', 'Le feu follet se souffle'],
    },
    kinds: {
        'Mère-Teigne': 'Mother', 'Gardien de cire': 'Warden', Rat: 'Rat', Teigne: 'Moth', 'Lutin de suie': 'Sprite', 'Chauve-souris de braise': 'Bat',
        'Scarabée de suif': 'Beetle', 'Larve à soie': 'Grub', 'Feu follet': 'Wick',
        'la Mère-Teigne': 'Mother', 'le Gardien': 'Warden', 'le rat': 'Rat', 'la teigne': 'Moth', 'le lutin': 'Sprite', 'la chauve-souris': 'Bat',
        'le scarabée': 'Beetle', 'la larve': 'Grub', 'le feu follet': 'Wick',
    },
}

/** Runs the careful party wins: one that falls is carried back to the inn, where the autoplay has no way on. */
const SEEDS = [1, 2, 3, 4, 6]

/** A fight won, as the pages read it: the kind of the first card of its row, of the foe beaten last, and of its closing line. */
interface FightEnd {
    first: string
    beatenLast: string
    closing: string
}

/** A boss's line read while other foes still stand: the boss it speaks of, and the kind beaten on the page before. */
interface BossFall {
    boss: string
    beatenBefore: string
}

/** The fights won along the pages, each read from its first card to its closing line, and the bosses' lines read before. */
function fightsRead(pages: readonly PageSeen[], words: FightWords): { ends: FightEnd[], bossFalls: BossFall[] } {
    const kindOf = (name: string) => words.kinds[name.replace(/ [ABC]$/u, '')] ?? `unknown ${name}`
    const ends: FightEnd[] = []
    const bossFalls: BossFall[] = []
    let first = ''
    let beatenLast = ''

    for (const page of pages) {
        if (first === '' && page.foes.length > 0) {
            first = kindOf(page.foes[0] ?? '')
        }
        const closing = Object.entries(words.endings).find(([, lines]) => lines.some(line => page.text.startsWith(line)))?.[0]

        // The closing line comes once the row is cleared; a boss's line read while foes stand is its fall.
        if (closing !== undefined && page.foes.length > 0) {
            bossFalls.push({ boss: closing, beatenBefore: beatenLast })
        } else if (closing !== undefined && first !== '') {
            ends.push({ first, beatenLast, closing })
            first = ''
        }
        const beaten = words.beaten.exec(page.text)?.[1]

        beatenLast = beaten === undefined ? '' : kindOf(beaten)
    }
    return { ends, bossFalls }
}

describe.each([
    ['English', candlewick, ENGLISH],
    ['French', candlewickInFrench, FRENCH],
] as const)('the end of a fight in %s', (_language: string, story: () => PlayableStory, words: FightWords) => {
    const runs = SEEDS.map(seed => playThrough(seed, story()))
    const read = runs.map(run => fightsRead(run.pages, words))
    const ends = read.flatMap(fights => fights.ends)
    const bossFalls = read.flatMap(fights => fights.bossFalls)

    it('closes on the foe beaten last, whichever card the row began with', () => {
        expect(ends.length).toBeGreaterThan(20)
        expect(ends.filter(end => end.closing !== end.beatenLast)).toEqual([])
        expect(ends.some(end => end.first !== end.beatenLast)).toBe(true)
    })

    it('says a boss\'s own line as it falls when other foes still stand, so every run reads the Moth Mother\'s', () => {
        expect(bossFalls.length).toBeGreaterThan(0)
        expect(bossFalls.filter(fall => !['Mother', 'Warden'].includes(fall.boss) || fall.beatenBefore !== fall.boss)).toEqual([])
        expect(runs.filter(run => !run.pages.some(page => page.text.startsWith(words.endings.Mother?.[0] ?? '')))).toEqual([])
    })

    it('closes the fights against each common kind in turns of phrase that change from one fight to the next', () => {
        const texts = runs.flatMap(run => run.pages.map(page => page.text))
        const used = Object.entries(words.endings).filter(([, lines]) => lines.length > 1)
            .map(([kind, lines]) => [kind, lines.filter(line => texts.some(text => text.startsWith(line))).length])

        expect(used.filter(([, count]) => Number(count) > 1).length).toBeGreaterThan(3)
    })
})

describe('the sample played in French', () => {
    const runs = SEEDS.map(seed => playThrough(seed, candlewickInFrench()))
    const shown = runs.flatMap(run => [...run.pages.map(page => page.text), ...run.options, ...run.pages.flatMap(page => page.foes)])

    it('shows no English: pages, options and foes’ cards all read in French', () => {
        const english = /\b(the|and|of|is|you|your|his|her|its|with|damage|beaten|strikes|back|foes?|other move|wick)\b/iu

        expect(shown.filter(text => english.test(text))).toEqual([])
        expect(shown.filter(text => text.includes('{'))).toEqual([])
    })

    it('names the box where the riddle is answered in French, its decision still the one the English text tests', () => {
        const story = candlewickInFrench()
        const riddles = story.chapters.flatMap(chapter => flattenStoredNodes(chapter.nodes)).filter(node => node.type === 'askCode')

        expect(riddles.map(riddle => [nameOf(story.project.decisions, riddle.decisionId), riddle.shownAs])).toEqual([['Riddle', 'Énigme']])
    })

    it('names each foe with its article, as the narration does', () => {
        const pages = runs.flatMap(run => run.pages.map(page => page.text))
        // The cards' names, capitalised as cards show them, read only where a card shows them.
        const bareName = /(?<!Mère-)\b(Teigne|Rat|Lutin|Chauve-souris|Scarabée|Larve|Feu follet)\b/u

        expect(pages.filter(text => bareName.test(text))).toEqual([])
        expect(pages.filter(text => /^(Le|La) (rat|teigne|lutin|chauve-souris|scarabée|larve|feu follet)( [ABC])? /u.test(text)).length).toBeGreaterThan(20)
        expect(pages.filter(text => /^Et voilà (le|la) /u.test(text)).length).toBeGreaterThan(20)
    })

    it('agrees each state with the gender of the foe or the member it names', () => {
        const pages = runs.flatMap(run => run.pages.map(page => page.text))
        // A state after a foe named with its article, `la teigne … vaincue`, or before a member's name, `Ligotée …, Bryn`.
        const afterFoe = /^(?:Et voilà )?(le|la|Le|La) [^,.]+?,? (vaincue?|aveuglée?|acculée?)[,.]/u
        const beforeMember = /^(Ligotée?) dans la soie de la larve, (\p{Lu}\p{L}+) /u
        const agrees = (text: string) => {
            const foe = afterFoe.exec(text)
            const member = beforeMember.exec(text)

            return (foe === null || (foe[1]?.toLowerCase() === 'la') === (foe[2]?.endsWith('e') ?? false))
                && (member === null || (member[2] === 'Bryn') === (member[1] === 'Ligotée'))
        }
        const agreeing = pages.filter(text => afterFoe.test(text) || beforeMember.test(text))

        expect(pages.filter(text => !agrees(text))).toEqual([])
        expect(agreeing.filter(text => /^Et voilà la .+ vaincue\.$/u.test(text)).length).toBeGreaterThan(5)
        expect(agreeing.filter(text => /^Et voilà le .+ vaincu\.$/u.test(text)).length).toBeGreaterThan(5)
        expect(shown.filter(text => text.includes('{') || /\b(?:masculine|feminine)\b/u.test(text))).toEqual([])
    })

    it('calls the burning a foe or a member suffers brûlure, never feu', () => {
        const lines = readFileSync(new URL('../../../../docs/sample/candlewick/candlewick.fr.txt', import.meta.url), 'utf8').split('\n')
        const listsAilments = (line: string) => line.includes('poison') && line.includes('soie')

        expect(lines.filter(listsAilments).filter(line => /\bfeu\b/u.test(line))).toEqual([])
        expect(lines.filter(listsAilments).every(line => line.includes('brûlure'))).toBe(true)
        expect(lines.filter(line => line.includes('feu du follet'))).toEqual([])
        expect(shown).toContain('Garran panse une blessure')
    })
})
