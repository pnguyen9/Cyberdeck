import {
    countingEnvironment,
    createProject,
    importText,
    type Environment,
    type ImportResult,
    type ProjectDocument,
    type StoryNode,
} from '../../src/index'
import { flattenNodes } from '../../src/importer/storyNodes'
import type { NodeStoring } from '../../src/storing/importRegistries'
import { registriesOfImport } from '../../src/storing/registriesOfImport'
import { monospaceLayout } from '../monospaceLayout'

export const NOW = '2026-10-26T10:00:00.000Z'

export const newProject = (environment: Environment = countingEnvironment({ date: NOW, idPrefix: 'project' })): ProjectDocument =>
    createProject({ name: 'Rain City', locale: 'en' }, environment)

export interface ImportedText {
    result: ImportResult
    /** Every node of the import, those inside conditions and loops included. */
    nodes: StoryNode[]
}

export function importLines(lines: readonly string[]): ImportedText {
    const result = importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

    return { result, nodes: [...result.chapters, ...result.scenes].flatMap(chapter => flattenNodes(chapter.nodes)) }
}

/** What storing the nodes of these lines needs, as `storeImport` prepares it, with no scenes. */
export function storingOf(lines: readonly string[], project: ProjectDocument = newProject()): NodeStoring & ImportedText {
    const imported = importLines(lines)
    const environment = countingEnvironment({ date: NOW })

    const registries = registriesOfImport(imported.result, project, imported.nodes, environment)

    return { ...imported, ...registries, environment, sceneIds: new Map(), dungeonIds: new Map() }
}

/** The first node of a type among those imported. */
export function firstOfType<Type extends StoryNode['type']>(nodes: readonly StoryNode[], type: Type): Extract<StoryNode, { type: Type }> {
    const found = nodes.find((node): node is Extract<StoryNode, { type: Type }> => node.type === type)

    if (found === undefined) {
        throw new Error(`No ${type} node among ${nodes.map(node => node.type).join(', ')}`)
    }
    return found
}
