import type { Locale } from '@cyberdeck/stage'
import { errorMessages, type ErrorMessages } from '../i18n/errorMessages'

/** An error said in the author's language: its English message is what code and tests see. */
export class AuthorError extends Error {
    constructor(readonly describe: (messages: ErrorMessages) => string) {
        super(describe(errorMessages.en))
    }
}

/** What an error caught says to the author. */
export function errorText(error: unknown, locale: Locale): string {
    if (error instanceof AuthorError) {
        return error.describe(errorMessages[locale])
    }
    return error instanceof Error ? error.message : String(error)
}
