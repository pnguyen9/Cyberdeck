/**
 * The TypeScript the message files compile to: one module with the `Messages` type, read from the source language,
 * and a folder per language holding its messages in that shape. The dotted keys become nested groups, so views read
 * `messages.library.sortNames[order]`. A message with parameters becomes a function of one object of them. The
 * output is plain code, plurals choosing through `Intl.PluralRules`, so the page runs no code compiled at run time
 * (no eval, no `new Function`) and the content security policy holds. Beside the messages, each language gives
 * `formatCount`, which writes a count the way the language writes numbers, for a figure a view shows on its own or
 * cut out of a sentence. The sections a package lists (`messagePackages.ts`) each compile to a module of their own,
 * which the language's module loads on demand.
 *
 * The type module sits at the top of the generated folder and every language module in the language's folder below
 * it, so the folders import one way only: a language's modules import the types, never the other way round. The
 * languages module, in a folder of its own above the languages', gathers them by language code.
 */

import { numberSegment } from './messageFile.ts'
import type { MessagePart, ParameterKind, ParsedMessage } from './messageSyntax.ts'

export interface GeneratedModule {
    /** The file's path inside the generated folder, such as `messageTypes.ts` or `en/messages.ts`. */
    readonly fileName: string
    readonly content: string
}

/** What a package's generated modules need to know besides its messages. */
export interface Emission {
    /** The top-level groups of the source language that compile to modules of their own, loaded on demand. */
    readonly sections: readonly string[]
    /**
     * The specifier a language's modules, one folder below the generated folder, import `select` and `plural` by:
     * stage's `shared/messageFormat.ts`, relative in stage and by its package name elsewhere.
     */
    readonly messageFormatModule: string
    /**
     * Whether the messages may hold inline tags (`<code>…</code>`), for a page that renders them, as the guide's build
     * does; an application's messages are plain text, and its views add any markup.
     */
    readonly tagged?: boolean
    /**
     * What the generated modules end their relative imports with: nothing for a bundler, `.js` for a package that
     * TypeScript resolves as Node does, such as Electron's main process, `.ts` for modules Node imports directly.
     */
    readonly importExtension?: '' | '.js' | '.ts'
}

export const typeModuleName = 'messageTypes.ts'

/** The name of a language's own module in its folder, which no section may take. */
export const languageModuleName = 'messages'

/** A group's entries by segment, in the order their first key is written. */
interface Group {
    readonly entries: Map<string, Group | ParsedMessage>
}

const isGroup = (entry: Group | ParsedMessage): entry is Group => 'entries' in entry

export const identifier = /^[A-Za-z][A-Za-z0-9]*$/
const propertyName = (segment: string): string => (identifier.test(segment) || numberSegment.test(segment) ? segment : JSON.stringify(segment))
const indentOf = (depth: number): string => '    '.repeat(depth)

function groupOf(messages: ReadonlyMap<string, ParsedMessage>): Group {
    const root: Group = { entries: new Map() }

    for (const [key, message] of messages) {
        const segments = key.split('.')
        const name = segments.pop() ?? key
        let group = root

        for (const segment of segments) {
            const existing = group.entries.get(segment)
            const next = existing !== undefined && isGroup(existing) ? existing : { entries: new Map<string, Group | ParsedMessage>() }

            group.entries.set(segment, next)
            group = next
        }
        group.entries.set(name, message)
    }
    return root
}

/** How to write a nested object: a type declaration or a value, each message by `leaf`. */
interface Writer {
    readonly declaration: boolean
    readonly leaf: (message: ParsedMessage) => string
    readonly comment: (key: string) => string | undefined
}

function nestedLines(group: Group, path: string, depth: number, writer: Writer): string[] {
    const indent = indentOf(depth)
    const ending = writer.declaration ? '' : ','

    return [...group.entries].flatMap(([segment, entry]) => {
        const key = path === '' ? segment : `${path}.${segment}`
        const description = writer.comment(key)
        const commentLines = description === undefined ? [] : [`${indent}/** ${description} */`]
        const opening = `${indent}${writer.declaration ? 'readonly ' : ''}${propertyName(segment)}: `

        if (!isGroup(entry)) return [...commentLines, `${opening}${writer.leaf(entry)}${ending}`]
        return [...commentLines, `${opening}{`, ...nestedLines(entry, key, depth + 1, writer), `${indent}}${ending}`]
    })
}

function parameterType(kind: ParameterKind): string {
    switch (kind.kind) {
        case 'value':
            return 'string | number'
        case 'number':
            return 'number'
        case 'choice':
            return kind.cases.map((choice) => JSON.stringify(choice)).join(' | ')
    }
}

function typeLeaf(message: ParsedMessage): string {
    if (message.parameters.size === 0) return 'string'
    const fields = [...message.parameters].map(([name, kind]) => `readonly ${name}: ${parameterType(kind)}`)

    return `(parameters: { ${fields.join('; ')} }) => string`
}

const header = (sourcePath: string): string =>
    `// Generated by \`npm run messages\` from ${sourcePath}. Edit the message file and run it again.\n`

const formatCountType = [
    `${indentOf(1)}/** A count, such as how many files were added, written the way the language writes numbers. */`,
    `${indentOf(1)}readonly formatCount: (count: number) => string`,
].join('\n')

/**
 * The types of the language modules of a package with sections, beside `Messages`: which sections load on demand,
 * and how. A package without sections has none: its language modules hold every message.
 */
function sectionTypes(sections: readonly string[]): string {
    return [
        '/** The sections loaded on demand, each from a module of its own, as messagePackages.ts lists them. */',
        `export type MessageSection = ${sections.map((section) => `'${section}'`).join(' | ')}`,
        '',
        '/** The messages that load with the language. */',
        'export type SharedMessages = Omit<Messages, MessageSection>',
        '',
        '/** Loads each section, from the module it compiles to. */',
        'export type SectionLoaders = { readonly [Section in MessageSection]: () => Promise<Messages[Section]> }',
    ].join('\n')
}

/** The module declaring `Messages`, from the source language's messages and descriptions, and any section types. */
export function typeModule(
    sourcePath: string,
    messages: ReadonlyMap<string, ParsedMessage>,
    descriptions: ReadonlyMap<string, string>,
    sections: readonly string[],
): string {
    const lines = nestedLines(groupOf(messages), '', 1, { declaration: true, leaf: typeLeaf, comment: (key) => descriptions.get(key) })
    const messagesType = `/** The package's words, in the shape every language's messages share. */\n` +
        `export interface Messages {\n${formatCountType}\n${lines.join('\n')}\n}`
    const declarations = sections.length > 0 ? [messagesType, sectionTypes(sections)] : [messagesType]

    return `${header(sourcePath)}\n${declarations.join('\n\n')}\n`
}

/** What the module of a language needs besides its messages. */
interface Needs {
    numbers: boolean
    cardinal: boolean
    ordinal: boolean
    select: boolean
}

function expressionOf(parts: readonly MessagePart[], needs: Needs): string {
    if (parts.length === 0) return '""'
    return parts.map((part) => partExpression(part, needs)).join(' + ')
}

function partExpression(part: MessagePart, needs: Needs): string {
    switch (part.kind) {
        case 'text':
            return JSON.stringify(part.text)
        case 'argument':
            return `String(parameters.${part.name})`
        case 'number':
            needs.numbers = true
            return `numbers.format(parameters.${part.name})`
        case 'select':
        case 'plural':
        case 'ordinal': {
            const branches = part.cases.map(({ key, parts }) => `[${JSON.stringify(key)}, ${expressionOf(parts, needs)}]`)
            const other = expressionOf(part.other, needs)
            const value = `parameters.${part.name}`

            if (part.kind === 'select') {
                needs.select = true
                return `select(${value}, [${branches.join(', ')}], ${other})`
            }
            const rules = part.kind === 'plural' ? 'cardinal' : 'ordinal'

            if (part.kind === 'plural') needs.cardinal = true
            else needs.ordinal = true
            return `plural(${rules}, ${value}, [${branches.join(', ')}], ${other})`
        }
    }
}

/** A language module's code for `group`: the imports and formatters its messages need, and their lines. */
interface ValueCode {
    readonly preamble: string
    readonly lines: readonly string[]
}

/** What a module of a language declares besides its messages. */
interface ModuleSetting {
    /** The types it imports from the type module. */
    readonly typeNames: readonly string[]
    /** Whether it declares `formatCount`, which writes numbers even when no message does. */
    readonly formatsCounts: boolean
}

const languageSetting: ModuleSetting = { typeNames: ['Messages'], formatsCounts: true }
const languageWithSectionsSetting: ModuleSetting = { typeNames: ['SectionLoaders', 'SharedMessages'], formatsCounts: true }
const sectionSetting: ModuleSetting = { typeNames: ['Messages'], formatsCounts: false }

/** The code wording the messages of `group` (keys below `path`) in `language`, for a module set up as `setting` says. */
function valueCodeOf(group: Group, path: string, language: string, emission: Emission, setting: ModuleSetting): ValueCode {
    const { messageFormatModule, importExtension = '' } = emission
    const needs: Needs = { numbers: setting.formatsCounts, cardinal: false, ordinal: false, select: false }
    const leaf = (message: ParsedMessage): string =>
        message.parameters.size === 0 ? expressionOf(message.parts, needs) : `(parameters) => ${expressionOf(message.parts, needs)}`
    const lines = nestedLines(group, path, 1, { declaration: false, leaf, comment: () => undefined })

    const runtime = [needs.cardinal || needs.ordinal ? 'plural' : null, needs.select ? 'select' : null].filter((name) => name !== null)
    const locale = JSON.stringify(language)
    const imports = [
        ...(runtime.length > 0 ? [`import { ${runtime.join(', ')} } from '${messageFormatModule}'`] : []),
        `import type { ${setting.typeNames.join(', ')} } from '../${typeModuleName.replace(/\.ts$/, '')}${importExtension}'`,
    ]
    const formatters = [
        ...(needs.cardinal ? [`const cardinal = new Intl.PluralRules(${locale})`] : []),
        ...(needs.ordinal ? [`const ordinal = new Intl.PluralRules(${locale}, { type: 'ordinal' })`] : []),
        ...(needs.numbers ? [`const numbers = new Intl.NumberFormat(${locale})`] : []),
    ]

    const formatterLines = formatters.length > 0 ? ['', ...formatters] : []

    return { preamble: [...imports, ...formatterLines].join('\n'), lines }
}

/** The file a section of `language` compiles to, beside the language's own module. */
export const sectionModuleName = (language: string, section: string): string => `${language}/${section}.ts`

/**
 * The modules of one language: its own, exporting the `messages` that load with it, and for a package with sections
 * a loader for each and one module per section, exporting the section under its own name, loaded when first needed.
 * `messages` are in the source language's key order.
 */
export function languageModules(path: string, language: string, messages: ReadonlyMap<string, ParsedMessage>, emission: Emission): GeneratedModule[] {
    const shared: Group = { entries: new Map() }
    const sections: [string, Group][] = []

    for (const [segment, entry] of groupOf(messages).entries) {
        if (emission.sections.includes(segment) && isGroup(entry)) sections.push([segment, entry])
        else shared.entries.set(segment, entry)
    }

    const hasSections = emission.sections.length > 0
    const { preamble, lines } = valueCodeOf(shared, '', language, emission, hasSections ? languageWithSectionsSetting : languageSetting)
    const formatCount = `${indentOf(1)}formatCount: (count) => numbers.format(count),`
    const content = [
        header(path),
        preamble,
        '',
        `export const messages: ${hasSections ? 'SharedMessages' : 'Messages'} = {\n${[formatCount, ...lines].join('\n')}\n}`,
        '',
        ...(hasSections ? [sectionLoadersCode(sections, emission), ''] : []),
    ].join('\n')
    const languageModule = { fileName: sectionModuleName(language, languageModuleName), content }

    return [languageModule, ...sections.map(([section, group]) => sectionModule(path, language, section, group, emission))]
}

/** The `sectionLoaders` of a language's module, importing each section's module when first asked. */
function sectionLoadersCode(sections: readonly (readonly [string, Group])[], emission: Emission): string {
    const extension = emission.importExtension ?? ''
    const loaders = sections.map(([section]) => `${indentOf(1)}${section}: async () => (await import('./${section}${extension}')).${section},`)

    return `export const sectionLoaders: SectionLoaders = {\n${loaders.join('\n')}\n}`
}

/** The module of one section in one language. */
function sectionModule(path: string, language: string, section: string, group: Group, emission: Emission): GeneratedModule {
    const { preamble, lines } = valueCodeOf(group, section, language, emission, sectionSetting)
    const content = [
        header(path),
        preamble,
        '',
        `export const ${section}: Messages['${section}'] = {\n${lines.join('\n')}\n}`,
        '',
    ].join('\n')

    return { fileName: sectionModuleName(language, section), content }
}

/** The top-level groups of `messages`, in the order their first key is written. */
export const topGroupsOf = (messages: ReadonlyMap<string, ParsedMessage>): string[] =>
    [...groupOf(messages).entries].flatMap(([segment, entry]) => (isGroup(entry) ? [segment] : []))

/** The file gathering every language's module, in a folder above the languages' own. */
export const languagesModuleName = 'languages/index.ts'

/** The module exporting `languages`, each language's module by its code, for every language with a message file. */
export function languagesModule(sourcePath: string, languages: readonly string[], emission: Emission): GeneratedModule {
    const imports = languages.map((language) => `import * as ${language} from '../${language}/${languageModuleName}${emission.importExtension ?? ''}'`)
    const content = [
        `// Generated by \`npm run messages\` from the message files in ${sourcePath.slice(0, sourcePath.lastIndexOf('/') + 1)}. Add or remove one and run it again.\n`,
        ...imports,
        '',
        `/** Each language's ${emission.sections.length > 0 ? 'messages and section loaders' : 'messages'}, by the code its message file is named after. */`,
        `export const languages = { ${languages.join(', ')} }`,
        '',
    ].join('\n')

    return { fileName: languagesModuleName, content }
}
