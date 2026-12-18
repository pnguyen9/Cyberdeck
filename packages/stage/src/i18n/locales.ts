/**
 * The languages Cyberdeck and Datajack are written in, by their code. Adding one takes its code here and its message
 * file, `messages/<code>.json`, in every package that has a `messages/` folder: `npm run messages` then compiles it
 * into the package's `generated/languages`, which the package's messages read, and refuses a message file for a code
 * missing here. The typecheck fails while a package lacks the file of a language listed here. Each language's way of
 * listing (`listText.ts`) and its name (`language.names` in stage's message files) are written for it too.
 *
 * Plain data with no imports, so the message compiler, which Node runs directly, reads the same list.
 */
export const LOCALES = ['en', 'fr'] as const
export type Locale = typeof LOCALES[number]
