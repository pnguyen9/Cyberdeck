import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { PlayableStory } from '../../src/index'
import { playThrough, type PageSeen } from './candlewickAutoplay'
import { candlewick, candlewickInFrench } from './candlewickStory'

/** The words a language of the sample writes about a fight's end, and the kinds of foe by the names its cards show. */
interface FightWords {
    /** The line saying a foe is beaten, its name in the first group. */
    beaten: RegExp
    /** The line closing a fight won, by the kind of foe it speaks of. */
    endings: Readonly<Record<string, string>>
    /** Each kind's name on the cards, a letter after it when several stand in the row. */
    kinds: Readonly<Record<string, string>>
}

const ENGLISH: FightWords = {
    beaten: /^(.+) is beaten\.$/u,
    endings: {
        Mother: 'The Moth Mother folds her wings',
        Warden: 'The Warden\'s wicks go out',
        Rat: 'The rat squeals',
        Moth: 'The moth drops to the floor',
        Sprite: 'The soot sprite puffs apart',
        Bat: 'The ember bat fizzles out',
        Beetle: 'The beetle rolls onto its back',
        Grub: 'The grub curls up',
        Wick: 'The will-o\'-wick shrinks',
    },
    kinds: {
        'Moth Mother': 'Mother', Warden: 'Warden', Rat: 'Rat', Moth: 'Moth', Sprite: 'Sprite', Bat: 'Bat', Beetle: 'Beetle', Grub: 'Grub',
        'Will-o\'-wick': 'Wick',
    },
}

const FRENCH: FightWords = {
    beaten: /^(.+) est hors de combat\.$/u,
    endings: {
        Mother: 'La Mère-Teigne replie ses ailes',
        Warden: 'Les mèches du Gardien s’éteignent',
        Rat: 'Le rat couine',
        Moth: 'La teigne tombe au sol',
        Sprite: 'Le lutin de suie se dissipe',
        Bat: 'La chauve-souris de braise grésille',
        Beetle: 'Le scarabée roule sur le dos',
        Grub: 'La larve se roule',
        Wick: 'Le feu follet rétrécit',
    },
    kinds: {
        'Mère-Teigne': 'Mother', 'Gardien de cire': 'Warden', Rat: 'Rat', Teigne: 'Moth', 'Lutin de suie': 'Sprite', 'Chauve-souris de braise': 'Bat',
        'Scarabée de suif': 'Beetle', 'Larve à soie': 'Grub', 'Feu follet': 'Wick',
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
        const closing = Object.entries(words.endings).find(([, line]) => page.text.startsWith(line))?.[0]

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
        expect(runs.filter(run => !run.pages.some(page => page.text.startsWith(words.endings.Mother ?? '')))).toEqual([])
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

    it('calls the burning a foe or a member suffers brûlure, never feu', () => {
        const lines = readFileSync(new URL('../../../../docs/sample/candlewick/candlewick.fr.txt', import.meta.url), 'utf8').split('\n')
        const listsAilments = (line: string) => line.includes('poison') && line.includes('soie')

        expect(lines.filter(listsAilments).filter(line => /\bfeu\b/u.test(line))).toEqual([])
        expect(lines.filter(listsAilments).every(line => line.includes('brûlure'))).toBe(true)
        expect(lines.filter(line => line.includes('feu du follet'))).toEqual([])
        expect(shown).toContain('Garran panse une blessure (et arrête poison, brûlure et soie)')
    })
})
