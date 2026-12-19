import { dungeonsOf, mapRowText } from '../format/dungeons'
import type { ChapterDocument, DungeonMark, ProjectDocument, StoredDungeon } from '../format/storyFormat'
import { TAG_KEYWORDS, tagText } from '../format/tags'
import { conditionText } from './conditionText'

/**
 * Every dungeon as drawn: `[dungeon: Name]` (`[dungeon: Name, map top right]` with a corner map), its rows with a space between squares, `[end]`, then an
 * `[at X: …]` sentence per mark and a `[view: …]` per picture drawn for a square and facing. `documents` hold the scenes the marks play.
 */
export function dungeonLines(project: ProjectDocument, documents: readonly ChapterDocument[]): string[] {
    return dungeonsOf(project).flatMap(dungeon => [
        tagText('dungeon', dungeon.mapCorner === undefined ? dungeon.name : `${dungeon.name}, map ${dungeon.mapCorner}`),
        ...dungeon.rows.map(mapRowText),
        tagText(TAG_KEYWORDS.end),
        ...dungeon.marks.map(mark => `[at ${mark.letter}: ${markPhrases(mark, dungeon, project, documents).join(', ')}]`),
        ...(dungeon.views ?? []).map(view => {
            const picture = project.backgrounds.find(background => background.id === view.backgroundId)?.name ?? ''

            return tagText('view', `${dungeon.name} ${view.square} facing ${view.facing} = ${picture}`)
        }),
    ])
}

/** A mark's phrases in the order a sentence reads best: what the square is, then what it plays, then when. */
export function markPhrases(mark: DungeonMark, dungeon: StoredDungeon, project: ProjectDocument, documents: readonly ChapterDocument[]): string[] {
    const scene = documents.find(document => document.id === mark.sceneId)
    const wayOut = project.decisions.find(decision => decision.id === dungeon.decisionId)?.values.find(value => value.id === mark.wayOutValueId)

    return [
        ...(mark.door === undefined ? [] : ['door']),
        ...(mark.door?.lockedUntil === undefined ? [] : [`locked until ${conditionText(mark.door.lockedUntil, project)}`]),
        ...(wayOut === undefined ? [] : [`way out = ${wayOut.name}`]),
        ...(scene === undefined ? [] : [`play ${scene.title ?? ''}`]),
        ...(mark.once === undefined ? [] : ['once']),
        ...(mark.condition === undefined ? [] : [`only if ${conditionText(mark.condition, project)}`]),
    ]
}
