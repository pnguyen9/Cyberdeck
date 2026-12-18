import type { Locale } from './locale'

/** « Endings reached: 2 of 5 », the same words on the end screen, in the journal and on the map. */
export const ENDINGS_REACHED: Readonly<Record<Locale, (reached: number, total: number) => string>> = {
    en: (reached, total) => `Endings reached: ${String(reached)} of ${String(total)}`,
    fr: (reached, total) => `Fins atteintes\u00a0: ${String(reached)} sur ${String(total)}`,
}
