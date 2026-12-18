import type { Locale } from './locale'

/** Each language's way of listing. The interface is written in British English, which sets no comma before "and". */
const LIST_FORMATS: Readonly<Record<Locale, Intl.ListFormat>> = {
    en: new Intl.ListFormat('en-GB', { type: 'conjunction' }),
    fr: new Intl.ListFormat('fr', { type: 'conjunction' }),
}

/** Each language's way of listing values after a label, where a sentence would say "and". */
const SHORT_LIST_FORMATS: Readonly<Record<Locale, Intl.ListFormat>> = {
    en: new Intl.ListFormat('en-GB', { type: 'conjunction', style: 'narrow' }),
    fr: new Intl.ListFormat('fr', { type: 'conjunction', style: 'narrow' }),
}

/** Names listed in a sentence: « a, b et c », "a, b and c". */
export function listText(items: readonly string[], locale: Locale): string {
    return LIST_FORMATS[locale].format(items)
}

/** Values listed after a label, outside a sentence: « a, b, c », "a, b, c". */
export function shortListText(items: readonly string[], locale: Locale): string {
    return SHORT_LIST_FORMATS[locale].format(items)
}
