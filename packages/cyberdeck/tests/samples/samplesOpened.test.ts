import {
    chapterIn,
    definitionsText,
    knownNamesForEdit,
    nodesText,
    previewDefinitions,
    previewNodeEdit,
    readGameArchive,
    type NodeEditTarget,
    type ProjectDocument,
} from '@cyberdeck/core'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildSample, PAGE_LAYOUT, SAMPLES } from '../../../../scripts/samples/sampleArchives'
import { storyWords } from '../../src/i18n/storyWords'

const samplesFolder = join(import.meta.dirname, '..', '..', '..', '..', 'docs', 'sample')

/** The entries drawn or played from a file, and lacking theirs. A character showing another's pictures waits for none. */
function entriesWithoutFile(project: ProjectDocument): string[] {
    const expressions = project.characters
        .filter(character => character.picturesFrom === undefined)
        .flatMap(character => character.expressions.map(expression => ({ ...expression, name: `${character.name} ${expression.name}` })))
    const { backgrounds, illustrations, music, sounds, videos, fonts } = project

    return [...expressions, ...backgrounds, ...illustrations, ...music, ...sounds, ...videos, ...fonts]
        .filter(entry => entry.assetId === null)
        .map(entry => entry.name)
}

describe.each(SAMPLES)('the sample $id opened in the editor', sample => {
    it('has a file for every entry, and no problem in its Text views, its cards and its definitions, in each language', async () => {
        const { archive } = await buildSample(sample, samplesFolder, new Date('2026-11-17T10:00:00Z'))
        const { manifest: { project }, chapters, scenes } = await readGameArchive(archive)
        const problems: string[] = []

        expect(entriesWithoutFile(project)).toEqual([])

        for (const language of ['en', ...sample.translations ?? []] as const) {
            const documents = [...chapters, ...scenes].map(document => chapterIn(document, language, project))
            const scenesRead = documents.filter(document => project.sceneOrder.includes(document.id))
            const words = language === 'fr' ? storyWords.fr : storyWords.en

            for (const document of documents) {
                // A block's text holds the cards inside it, read there as the Text view reads them.
                const opened: { target: NodeEditTarget, nodes: typeof document.nodes }[] = [
                    { target: { type: 'whole' }, nodes: document.nodes },
                    ...document.nodes.map(node => ({ target: { type: 'replace' as const, nodeId: node.id }, nodes: [node] })),
                ]

                for (const { target, nodes } of opened) {
                    const text = nodesText(project, nodes, scenesRead, language)
                    const knownNames = knownNamesForEdit(project, documents, document.id, target, words)
                    const preview = previewNodeEdit(text, project, documents, document.id, target, PAGE_LAYOUT, words, knownNames)

                    problems.push(...preview.problems.map(problem => `${language}, ${document.title ?? ''}, ${target.type}: ${JSON.stringify(problem)}`))
                }
            }
            const definitions = previewDefinitions(definitionsText(project, documents), project, { documents, words }, PAGE_LAYOUT)

            problems.push(...definitions.problems.map(problem => `${language}, definitions: ${JSON.stringify(problem)}`))
        }
        expect(problems).toEqual([])
    }, 120_000)
})
