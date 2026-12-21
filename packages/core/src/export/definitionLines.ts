import { writtenAmount } from '../format/counterNumbers'
import { listsOf } from '../format/lists'
import { ENDINGS_REACHED, shownWhileNotZero } from '../format/storyFormat'
import { flattenStoredNodes } from '../format/storyNodes'
import type { ChapterDocument, DefinitionKind, ProjectDocument } from '../format/storyFormat'
import { TAG_KEYWORDS, tagText } from '../format/tags'
import { isPropertyAlone } from '../format/textStyles'
import { required } from '../shared/required'
import { dungeonsOf } from '../format/dungeons'
import { firstLanguageOf } from '../format/languages'
import { dungeonLines } from './dungeonLines'
import type { Gender } from '../format/grammaticalGender'

/**
 * The declaration of a decision, a counter or a style, as written, the words its values read as in `language`. Null for
 * one the project does not have.
 */
export function definitionLine(
    project: ProjectDocument,
    kind: DefinitionKind,
    definedId: string,
    language: string = firstLanguageOf(project),
): string | null {
    if (kind === 'decision') {
        const decision = project.decisions.find(candidate => candidate.id === definedId)

        if (decision === undefined) {
            return null
        }
        const flags = `${decision.multiple ? ' multi' : ''}${decision.lasting === true ? ' lasting' : ''}`

        const values = decision.values.map(value => withGenderMark(shownAsText(value.name, value.shownAs, language), value.gender?.[language]))

        return `[decision${flags}: ${decision.name} = ${values.join(' | ')}]`
    }

    if (kind === 'counter') {
        const counter = project.counters.find(candidate => candidate.id === definedId)

        return counter === undefined
            ? null
            : `[counter${counter.lasting === true ? ' lasting' : ''}: ${counter.name} = ${writtenAmount(counter.initial, counter)}]`
    }
    const style = project.styles.find(candidate => candidate.id === definedId)

    return style === undefined ? null : tagText(TAG_KEYWORDS.style, `${style.name} = ${style.properties.length === 0 ? 'plain' : style.properties.join(', ')}`)
}

/**
 * The declarations of the project's own definitions: those of no chapter that are not made by use
 * alone. Made by use alone are a decision made by its choices, its codes or its dungeon, a counter made by its `[add]` and a
 * style named after a property. Place names and the names characters are read by are written in `language`, the
 * story's first by default.
 */
export function globalDefinitionLines(
    project: ProjectDocument,
    documents: readonly ChapterDocument[],
    language: string = firstLanguageOf(project),
): string[] {
    const nodes = documents.flatMap(document => flattenStoredNodes(document.nodes))
    const homed = new Set(nodes.flatMap(node => node.type === 'definition' ? [node.definedId] : []))
    const chosen = new Set([
        ...nodes.flatMap(node => node.type === 'choice' || node.type === 'askCode' ? [node.decisionId] : []),
        ...dungeonsOf(project).map(dungeon => dungeon.decisionId),
    ])
    // Counters that an `[add]` or an `[ask number]` makes come back with it and need no declaration.
    const added = new Set(
        nodes.flatMap(node => ((node.type === 'count' && node.operation === 'add') || node.type === 'askNumber' ? [node.counterId] : [])),
    )

    return [
        ...project.decisions
            .filter(decision => !homed.has(decision.id) && !(decision.implicit === true && chosen.has(decision.id)))
            .map(decision => required(definitionLine(project, 'decision', decision.id, language))),
        // The clock's counters belong to every story, so they are never declared.
        ...project.counters
            .filter(counter => counter.clock === undefined && !homed.has(counter.id) && !(counter.implicit === true && added.has(counter.id)))
            .map(counter => required(definitionLine(project, 'counter', counter.id))),
        ...project.styles
            .filter(style => style.implicit !== true && !homed.has(style.id) && !isPropertyAlone(style))
            .map(style => required(definitionLine(project, 'style', style.id))),
        // Lists belong to every chapter, so they are declared with the definitions.
        ...listsOf(project).map(list => `[list: ${list.name}${listItemsText(list.initial)}]`),
        // Dungeons, like lists, belong to the whole story.
        ...dungeonLines(project, documents, language),
        ...(project.foeStats ?? []).flatMap(stats => {
            const character = project.characters.find(candidate => candidate.id === stats.characterId)
            const written = [
                ...stats.stats.map(stat => `${stat.name} ${writtenAmount(stat.initial, stat)}`),
                ...(stats.size === undefined ? [] : [stats.size === 2 ? 'drawn twice as large' : `drawn ${String(stats.size)} times as large`]),
            ].join(', ')

            return character === undefined ? [] : [`[stats: ${character.name} has ${written}]`]
        }),
        ...project.characters.flatMap(character => {
            const lender = project.characters.find(candidate => candidate.id === character.picturesFrom)

            return lender === undefined ? [] : [`[character: ${character.name} = ${lender.name}]`]
        }),
        ...project.characters.flatMap(character => {
            const words = character.named?.[language]
            const gender = character.gender?.[language]

            return words === undefined && gender === undefined
                ? []
                : [`[character: ${withGenderMark(shownAsText(character.name, character.named, language), gender)}]`]
        }),
        ...shownLines(project, language),
    ]
}

/**
 * `[shown: …]`, `[shown while not zero: …]` and `[shown after an ending: …]`: how the definitions write
 * what players may see, with the words players read for each name in `language`.
 */
function shownLines(project: ProjectDocument, language: string): string[] {
    const nameOf = new Map([...project.decisions, ...project.counters]
        .map(entry => [entry.id, shownAsText(entry.name, project.shown.names?.[entry.id], language)]))
    const names = (ids: readonly string[], endings: boolean) => [
        ...ids.flatMap(id => nameOf.get(id) ?? []),
        ...(endings ? [ENDINGS_REACHED] : []),
    ]
    const always = names(project.shown.always, project.shown.endings === 'always')
    const afterAnEnding = names(project.shown.afterAnEnding, project.shown.endings === 'afterAnEnding')
    const whileNotZero = names(shownWhileNotZero(project.shown), false)

    return [
        ...(always.length === 0 ? [] : [`[shown: ${always.join(', ')}]`]),
        ...(whileNotZero.length === 0 ? [] : [`[shown while not zero: ${whileNotZero.join(', ')}]`]),
        ...(afterAnEnding.length === 0 ? [] : [`[shown after an ending: ${afterAnEnding.join(', ')}]`]),
    ]
}

/**
 * What a list holds at first, as its declaration writes it: ` = 16 × none`, ` = cat | dog`, or
 * nothing.
 */
function listItemsText(items: readonly string[]): string {
    if (items.length === 0) {
        return ''
    }
    const first = required(items[0])

    return items.length > 1 && items.every(item => item === first) ? ` = ${String(items.length)} × ${first}` : ` = ${items.join(' | ')}`
}

/** Words with the grammatical gender ending them, `la teigne (feminine)`, or as they are for no gender. */
function withGenderMark(words: string, gender: Gender | undefined): string {
    return gender === undefined ? words : `${words} (${gender})`
}

/** A name with the words players read for it in a language, `Rat as le rat`, or the name alone when it has none there. */
function shownAsText(name: string, shownAs: Readonly<Record<string, string>> | undefined, language: string): string {
    const words = shownAs?.[language]

    return words === undefined ? name : `${name} as ${words}`
}
