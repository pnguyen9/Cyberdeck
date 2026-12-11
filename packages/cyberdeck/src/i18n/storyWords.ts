import type { StoryWords } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'

/** The words core puts around names and story syntax in places and markers, in each language of the editor. */
export const storyWords: Readonly<Record<Locale, StoryWords>> = {
    en: {
        page: number => `page ${number}`,
        choice: number => `choice ${number}`,
        after: number => `after ${number}`,
        atTheStart: 'at the start',
        untitledChapter: 'Untitled chapter',
        scene: title => `Scene: ${title}`,
        colon: ': ',
        several: 'several',
        startsAt: amount => `starts at ${amount}`,
        askedName: (name, defaultName) => defaultName === '' ? name : `${name}, ${defaultName} by default`,
        fromTheCss: 'from the CSS',
        none: 'none',
        noMore: value => `no more ${value}`,
        outOfTheLoop: 'out of the loop',
        repeatsUntilBreak: 'repeats until a break',
        loop: 'loop',
    },
    fr: {
        page: number => `page ${number}`,
        choice: number => `choix ${number}`,
        after: number => `après ${number}`,
        atTheStart: 'au début',
        untitledChapter: 'Chapitre sans titre',
        scene: title => `Scène\u00a0: ${title}`,
        colon: '\u00a0: ',
        several: 'plusieurs',
        startsAt: amount => `commence à ${amount}`,
        askedName: (name, defaultName) => defaultName === '' ? name : `${name}, ${defaultName} par défaut`,
        fromTheCss: 'défini dans le CSS',
        none: 'retrait de toutes les valeurs',
        noMore: value => `retrait de ${value}`,
        outOfTheLoop: 'sortie de la boucle',
        repeatsUntilBreak: 'se répète jusqu’à un break',
        loop: 'boucle',
    },
}
