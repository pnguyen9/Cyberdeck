/** The languages of the pages, which the dialogs the shell opens for them speak too. */
export type DialogLanguage = 'en' | 'fr'

/** The words in the page's language; English for a language the shell does not know. */
export function inDialogLanguage<Words>(words: Readonly<Record<DialogLanguage, Words>>, language: unknown): Words {
    return typeof language === 'string' && Object.hasOwn(words, language)
        ? words[language as DialogLanguage]
        : words.en
}
