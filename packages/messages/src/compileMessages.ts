/**
 * Compiles a package's message files, one per language, into the TypeScript modules under its `src/i18n/generated/`.
 * The source language decides the keys, the parameters and the `Messages` type, and describes every message; every
 * other language must have exactly its keys, with the same parameters, and be one the applications speak. Used by
 * `npm run messages` and by the test that keeps the committed modules in step with the files; the applications only
 * import the generated modules.
 */

import {
    identifier,
    languageModuleName,
    languageModules,
    languagesModule,
    topGroupsOf,
    typeModule,
    typeModuleName,
    type Emission,
    type GeneratedModule,
} from './emitMessages.ts'
import { readMessageFile, type Checked, type MessageFile } from './messageFile.ts'
import { parseMessage, pluralCategoriesOf, type MessagePart, type ParameterKind, type ParsedMessage } from './messageSyntax.ts'

export interface MessageSource {
    /** Such as `packages/datajack/messages/en.json`; problems name it. */
    readonly path: string
    readonly text: string
}

const sameKind = (source: ParameterKind, translated: ParameterKind): boolean =>
    source.kind === translated.kind &&
    (source.kind !== 'choice' || translated.kind !== 'choice' || translated.cases.every((choice) => source.cases.includes(choice)))

/** A select, plural or ordinal part; `selectsIn` keeps the selects. */
type ChoicePart = Extract<MessagePart, { readonly cases: readonly unknown[] }>

/** Every select in `parts`, nested ones included. */
function selectsIn(parts: readonly MessagePart[]): ChoicePart[] {
    return parts.flatMap((part): ChoicePart[] => {
        if (part.kind !== 'select' && part.kind !== 'plural' && part.kind !== 'ordinal') return []
        const nested = [...part.cases.flatMap((choice) => selectsIn(choice.parts)), ...selectsIn(part.other)]

        return part.kind === 'select' ? [part, ...nested] : nested
    })
}

const wordsNothing = (parts: readonly MessagePart[]): boolean => parts.every((part) => part.kind === 'text' && part.text.trim() === '')

/**
 * The source's cases a translated select leaves to an `other` that words nothing: the source's own
 * `other` may be empty because its cases cover every code, so a translation leaving one out would
 * show nothing for it.
 */
function uncoveredCases(select: ChoicePart, sourceKind: ParameterKind | undefined): string[] {
    if (sourceKind?.kind !== 'choice' || !wordsNothing(select.other)) return []
    const covered = new Set(select.cases.map((choice) => choice.key))

    return sourceKind.cases.filter((choice) => !covered.has(choice))
}

const describeKind = (kind: ParameterKind): string => (kind.kind === 'choice'
    ? `a select of ${kind.cases.join(', ')}`
    : kind.kind === 'number' ? 'a number' : 'an argument')

function parsedMessages(file: MessageFile, problems: string[], tagged: boolean): Map<string, ParsedMessage> {
    const parsed = new Map<string, ParsedMessage>()
    const categories = pluralCategoriesOf(file.language)

    for (const [key, source] of file.messages) {
        const result = parseMessage(source, categories, tagged)

        if (result.ok) parsed.set(key, result.message)
        else problems.push(`${file.path} "${key}" ${result.problem}`)
    }
    return parsed
}

/** Problems with a translation's keys and parameters, measured against the source language's. */
function translationProblems(file: MessageFile, translated: ReadonlyMap<string, ParsedMessage>, source: ReadonlyMap<string, ParsedMessage>): string[] {
    const problems: string[] = []

    if (file.descriptions.size > 0) problems.push(`${file.path} has descriptions; they belong in the source language's file`)

    for (const key of source.keys()) {
        if (!file.messages.has(key)) problems.push(`${file.path} is missing "${key}"`)
    }

    for (const key of file.messages.keys()) {
        if (!source.has(key)) problems.push(`${file.path} has "${key}", which the source language lacks`)
    }

    for (const [key, message] of translated) {
        const expected = source.get(key)?.parameters

        if (expected === undefined) continue
        const names = [...new Set([...expected.keys(), ...message.parameters.keys()])]

        for (const name of names) {
            const sourceKind = expected.get(name)
            const kind = message.parameters.get(name)

            if (sourceKind === undefined) problems.push(`${file.path} "${key}" uses {${name}}, which the source language's message lacks`)
            else if (kind === undefined) problems.push(`${file.path} "${key}" leaves out {${name}}`)
            else if (!sameKind(sourceKind, kind)) {
                problems.push(`${file.path} "${key}" uses {${name}} as ${describeKind(kind)}, not ${describeKind(sourceKind)}`)
            }
        }

        for (const select of selectsIn(message.parts)) {
            const missing = uncoveredCases(select, expected.get(select.name))

            if (missing.length > 0) {
                problems.push(`${file.path} "${key}" leaves out ${missing.join(', ')} of {${select.name}}, which its empty other case would show as nothing`)
            }
        }
    }
    return problems
}

/** The keys of the source language's messages that have no `"@key"` description of their own. */
const undescribedKeys = (file: MessageFile): string[] => [...file.messages.keys()].filter((key) => !file.descriptions.has(key))

/** Why `section` can't be compiled to a module of its own, or null. */
function sectionProblem(section: string, groups: readonly string[]): string | null {
    if (!groups.includes(section)) return `has no group "${section}" to compile as a section`

    if (!identifier.test(section) || section === languageModuleName) {
        return `has a section "${section}" that can't name a module: use a word of letters and digits other than "${languageModuleName}"`
    }
    return null
}

/** The languages a package's message files may be written in. */
export interface Languages {
    /** The language whose file sets the keys, the parameters and the `Messages` type. */
    readonly source: string
    /** Every language the applications speak: a message file for another one is refused. */
    readonly spoken: readonly string[]
}

/**
 * The generated modules for `sources`, the file of the source language among them, or every problem found. Each of
 * the emission's sections, a top-level group of the source language, compiles to a module of its own per language.
 */
export function compileMessages(sources: readonly MessageSource[], languageSetting: Languages, emission: Emission): Checked<GeneratedModule[]> {
    const problems: string[] = []
    const files: MessageFile[] = []
    const sourceLanguage = languageSetting.source

    for (const { path, text } of sources) {
        const read = readMessageFile(path, text)

        if (!read.ok) problems.push(...read.problems)
        else if (languageSetting.spoken.includes(read.value.language)) files.push(read.value)
        else problems.push(`${path} is in ${read.value.language}, which the applications don't speak: add it to stage's LOCALES first`)
    }
    const languages = files.map((file) => file.language)
    const repeated = languages.find((language, languageIndex) => languages.indexOf(language) !== languageIndex)

    if (repeated !== undefined) problems.push(`There are two message files for ${repeated}`)
    const sourceFile = files.find((file) => file.language === sourceLanguage)

    if (sourceFile === undefined) {
        if (problems.length === 0) problems.push(`There is no message file for the source language, ${sourceLanguage}`)
        return { ok: false, problems }
    }

    const tagged = emission.tagged ?? false
    const source = parsedMessages(sourceFile, problems, tagged)

    for (const key of undescribedKeys(sourceFile)) {
        problems.push(`${sourceFile.path} "${key}" has no "@${key}" description for whoever words it in another language`)
    }
    const groups = topGroupsOf(source)

    for (const section of emission.sections) {
        const problem = sectionProblem(section, groups)

        if (problem !== null) problems.push(`${sourceFile.path} ${problem}`)
    }
    const sectionsInFileOrder = groups.filter((group) => emission.sections.includes(group))
    const modules: GeneratedModule[] = [
        { fileName: typeModuleName, content: typeModule(sourceFile.path, source, sourceFile.descriptions, sectionsInFileOrder) },
    ]

    for (const file of files) {
        const translated = file === sourceFile ? source : parsedMessages(file, problems, tagged)

        if (file !== sourceFile) problems.push(...translationProblems(file, translated, source))
        const ordered = new Map([...source.keys()].flatMap((key) => {
            const message = translated.get(key)

            return message === undefined ? [] : [[key, message] as const]
        }))

        modules.push(...languageModules(file.path, file.language, ordered, { ...emission, sections: sectionsInFileOrder }))
    }
    modules.push(languagesModule(sourceFile.path, files.map((file) => file.language).sort(), emission))
    return problems.length > 0 ? { ok: false, problems } : { ok: true, value: modules }
}
