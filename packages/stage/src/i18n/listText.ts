import type { Locale } from './locale'

/** Each language's way of listing. The interface is written in British English, which sets no comma before "and". */
const LIST_FORMATS: Readonly<Record<Locale, Intl.ListFormat>> = {
    en: new Intl.ListFormat('en-GB', { type: 'conjunction' }),
    fr: new Intl.ListFormat('fr', { type: 'conjunction' }),
}

/** Names listed in a sentence: « a, b et c », "a, b and c". */
export function listText(items: readonly string[], locale: Locale): string {
    return LIST_FORMATS[locale].format(items)
}
