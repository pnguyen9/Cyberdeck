import { checkAuthorCss } from '../format/authorCss'
import type { Environment, ProjectDocument } from '../format/storyFormat'
import type { ImportResult, StoryNode } from '../importer/importTypes'
import type { KnownOffers } from '../importer/offeredDecisions'
import { countersOfImport } from './counterRegistry'
import { decisionsOfImport } from './decisionRegistry'
import type { ImportRegistries } from './importRegistries'
import { listReadingOf } from './listReading'
import { listsOfImport } from './listRegistry'
import { askedNamesOfImport, NameRegistry } from './nameRegistries'
import { stageOfImport } from './stageOfImport'
import { StyleRegistry } from './styleRegistry'

/**
 * The registries in the order each needs the others: decisions, then counters (a clock's name may be
 * a decision's), lists, asked names, the stage (a grid's tiles read lists and decisions), and the
 * endings, memories and styles that nodes create as they are stored.
 */
export function registriesOfImport(
    result: ImportResult,
    project: ProjectDocument,
    importedNodes: readonly StoryNode[],
    environment: Environment,
    knownOffers?: KnownOffers,
): ImportRegistries {
    const decisions = decisionsOfImport(project.decisions, result.decisions, importedNodes, environment, result.dungeons, knownOffers)
    const counters = countersOfImport(project.counters, result.counters, importedNodes, environment, name => decisions.has(name))
    const lists = listsOfImport(project.lists ?? [], result.lists, environment)
    const reading = listReadingOf(lists, decisions, counters)
    const askedNames = askedNamesOfImport(project.askedNames, importedNodes, environment)
    const stage = stageOfImport(project, result, importedNodes, environment, decisions, reading)

    return {
        decisions,
        counters,
        reading,
        askedNames,
        stage,
        endings: new NameRegistry(project.endings, environment),
        memories: new NameRegistry(project.memories, environment),
        styles: new StyleRegistry(project.styles, result.styles, environment, new Set(checkAuthorCss(project.css).classes)),
    }
}
