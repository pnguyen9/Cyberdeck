import { nodeIdsIn, withTranslationsSharingIds, type ChapterDocument, type IdChanges } from '@cyberdeck/core'

/**
 * The node identifiers a newer export of a game changed, for the progress and saves that name them: those of the
 * installed translations that shared none with their first language, each to the first language's it lines up with.
 * Only an identifier the newer export lacks changes, and only to one it has: anything else is still played as
 * it was named.
 */
export function installedIdChanges(installed: readonly ChapterDocument[], newer: readonly ChapterDocument[]): IdChanges {
    const newerIds = new Set(newer.flatMap(document => [
        ...nodeIdsIn(document.nodes),
        ...Object.values(document.translations ?? {}).flatMap(translation => nodeIdsIn(translation.nodes)),
    ]))
    const replaced = installed.filter(document => newer.some(candidate => candidate.id === document.id))

    return new Map(replaced
        .flatMap(document => [...withTranslationsSharingIds(document).changes])
        .filter(([ownId, sharedId]) => !newerIds.has(ownId) && newerIds.has(sharedId)))
}
