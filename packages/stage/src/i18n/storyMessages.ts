import { localeOf, type Locale } from './locale'

/**
 * The words the player shows as part of the game, at its end: in the game's language, whoever plays it.
 * The journal and the map count the endings reached in the same words, in the player's language.
 */
const en = {
    theEnd: 'The end.',
    toBeContinued: 'To be continued…',
    endingsReached: (reached: number, total: number) => `Endings reached: ${String(reached)} of ${String(total)}`,
}

export type StoryMessages = typeof en

const fr: StoryMessages = {
    theEnd: 'Fin.',
    toBeContinued: 'À suivre…',
    endingsReached: (reached, total) => `Fins atteintes\u00a0: ${String(reached)} sur ${String(total)}`,
}

export const storyMessages = { en, fr }

/** The language a game is written in, English when it is one we do not speak. */
export function storyLocale(project: { locale: string }): Locale {
    return localeOf(project.locale) ?? 'en'
}
