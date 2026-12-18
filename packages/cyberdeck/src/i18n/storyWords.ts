import type { StoryWords } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { messagesIn } from './messages'

/** The words core puts around names and story syntax in places and markers, in a language of the editor. */
function storyWordsIn(locale: Locale): StoryWords {
    const words = messagesIn(locale).storyWords

    return {
        page: number => words.page({ number }),
        choice: number => words.choice({ number }),
        after: number => words.after({ number }),
        atTheStart: words.atTheStart,
        untitledChapter: words.untitledChapter,
        scene: title => words.scene({ title }),
        holding: (name, held) => words.holding({ name, held }),
        several: name => words.several({ name }),
        startsAt: amount => words.startsAt({ amount }),
        askedName: (name, defaultName) => defaultName === '' ? name : words.askedNameWithDefault({ name, defaultName }),
        fromTheCss: words.fromTheCss,
        none: words.none,
        noMore: value => words.noMore({ value }),
        outOfTheLoop: words.outOfTheLoop,
        repeatsUntilBreak: words.repeatsUntilBreak,
        loop: words.loop,
    }
}

/** The story words in each language of the editor. */
export const storyWords: Readonly<Record<Locale, StoryWords>> = { en: storyWordsIn('en'), fr: storyWordsIn('fr') }
