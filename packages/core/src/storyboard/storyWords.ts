/**
 * The ordinary words core puts around names and story syntax in what the editor shows: places in a
 * chapter, and a few on markers. The editor gives those of its language. The syntax itself, such as
 * `[set: …]` or `else`, is the same in every language.
 */
export interface StoryWords {
    page: (number: string) => string
    choice: (number: string) => string
    after: (number: string) => string
    atTheStart: string
    untitledChapter: string
    scene: (title: string) => string
    /** A name and what it holds: `Trust: starts at 2`, in French with a non-breaking space before the colon. */
    holding: (name: string, held: string) => string
    /** The name of a decision several values of which can hold at once: `Clues (several)`. */
    several: (name: string) => string
    /** A name asked for, and what stands in until the player gives one. */
    askedName: (name: string, defaultName: string) => string
    /** What a counter holds before anything changes it. */
    startsAt: (amount: string) => string
    /** In place of the properties of a style drawn by the CSS alone. */
    fromTheCss: string
    /** A decision with every value taken away. */
    none: string
    noMore: (value: string) => string
    outOfTheLoop: string
    repeatsUntilBreak: string
    loop: string
}
