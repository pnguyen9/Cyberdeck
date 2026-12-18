import type { StoryWords } from '../src/index'

/** The words the editor gives in English, for tests that read places and markers. */
export const englishStoryWords: StoryWords = {
    page: number => `page ${number}`,
    choice: number => `choice ${number}`,
    after: number => `after ${number}`,
    atTheStart: 'at the start',
    untitledChapter: 'Untitled chapter',
    scene: title => `Scene: ${title}`,
    holding: (name, held) => `${name}: ${held}`,
    several: name => `${name} (several)`,
    startsAt: amount => `starts at ${amount}`,
    askedName: (name, defaultName) => defaultName === '' ? name : `${name}, ${defaultName} by default`,
    fromTheCss: 'from the CSS',
    none: 'none',
    noMore: value => `no more ${value}`,
    outOfTheLoop: 'out of the loop',
    repeatsUntilBreak: 'repeats until a break',
    loop: 'loop',
}
