import { dungeonSounds, dungeonsOf, mapRowText } from '../format/dungeons'
import {
    DUNGEON_SOUND_DIRECTIVES,
    type ChapterDocument,
    type DungeonEveryStep,
    type DungeonMark,
    type ProjectDocument,
    type StoredDungeon,
} from '../format/storyFormat'
import { TAG_KEYWORDS, tagText } from '../format/tags'
import { countTagText, describeAssignment, describeCopy, describeDraw, quotedLine } from '../storyboard/describeNodes'
import { conditionText } from './conditionText'
import { firstLanguageOf } from '../format/languages'
import { sightPhrase } from '../format/wallSets'

/**
 * Every dungeon as drawn: `[dungeon: Name]` (`[dungeon: Name, map top right]` with a corner map), its rows with a space between squares, `[end]`, then an
 * `[at X: …]` sentence per mark, `[every step: …]`, its sounds and a `[view: …]` per picture drawn for a square and facing. `documents` hold the
 * scenes the marks play; place names are written in `language`, the text's.
 */
export function dungeonLines(project: ProjectDocument, documents: readonly ChapterDocument[], language: string): string[] {
    return dungeonsOf(project).flatMap(dungeon => [
        tagText('dungeon', [dungeon.name, ...dungeonPhrases(dungeon, project, language)].join(', ')),
        ...dungeon.rows.map(mapRowText),
        tagText(TAG_KEYWORDS.end),
        ...dungeon.marks.map(mark => `[at ${mark.letter}: ${markPhrases(mark, dungeon, project, documents, language).join(', ')}]`),
        ...(dungeon.everyStep === undefined ? [] : [tagText('every step', everyStepPhrases(dungeon.everyStep, project, documents, language).join(', '))]),
        ...dungeonSounds(dungeon).flatMap(({ kind, soundId }) => {
            const sound = project.sounds.find(candidate => candidate.id === soundId)

            return sound === undefined ? [] : [tagText(DUNGEON_SOUND_DIRECTIVES[kind], sound.name)]
        }),
        ...(dungeon.views ?? []).map(view => {
            const picture = project.backgrounds.find(background => background.id === view.backgroundId)?.name ?? ''

            return tagText('view', `${dungeon.name} ${view.square} facing ${view.facing} = ${picture}`)
        }),
    ])
}

/** What a dungeon's sentence says after its name: its wall set, how far the party sees, the corner of its small map, then its name in the language. */
function dungeonPhrases(dungeon: StoredDungeon, project: ProjectDocument, language: string): string[] {
    const wallSet = project.characters.find(character => character.id === dungeon.wallSetId)
    const sightFrom = project.counters.find(counter => counter.id === dungeon.sightFrom)
    const sight = sightFrom === undefined ? dungeon.sight : `{${sightFrom.name}}`

    return [
        ...(wallSet === undefined ? [] : [`walls of ${wallSet.name}`]),
        ...(sight === undefined ? [] : [`seeing ${sightPhrase(sight)}`]),
        ...(dungeon.mapCorner === undefined ? [] : [`map ${dungeon.mapCorner}`]),
        ...namedPhrase(dungeon.named, language),
    ]
}

/** `named The wax store`: a place's name in a language, when it has one there. */
function namedPhrase(named: Readonly<Record<string, string>> | undefined, language: string): string[] {
    const name = named?.[language]

    return name === undefined ? [] : [`named ${name}`]
}

/**
 * A mark's phrases in the order a sentence reads best: what the square is and is named, in `language` (the story's
 * first by default), then what it plays, then when.
 */
export function markPhrases(
    mark: DungeonMark,
    dungeon: StoredDungeon,
    project: ProjectDocument,
    documents: readonly ChapterDocument[],
    language: string = firstLanguageOf(project),
): string[] {
    const shown = project.characters.find(character => character.id === mark.showCharacterId)
    const wayOut = project.decisions.find(decision => decision.id === dungeon.decisionId)?.values.find(value => value.id === mark.wayOutValueId)
    // `once` and `also when observed` tell when something plays: they go with a line the language does not have yet.
    const played = playedPhrases(mark, project, documents, language)
    const isPlayed = played.length > 0

    return [
        ...(mark.door === undefined ? [] : ['door']),
        ...(mark.door?.lockedUntil === undefined ? [] : [`locked until ${conditionText(mark.door.lockedUntil, project)}`]),
        ...(wayOut === undefined ? [] : [`way out = ${wayOut.name}`]),
        ...(shown === undefined ? [] : [shownPhrase(shown.name, mark, project)]),
        ...(mark.onMap === undefined ? [] : ['shown on the map']),
        ...namedPhrase(mark.named, language),
        ...played.map(phrase => mark.observed === true ? `${phrase} when observed` : phrase),
        ...(mark.once === undefined || !isPlayed ? [] : ['once']),
        ...(mark.condition === undefined ? [] : [`only if ${conditionText(mark.condition, project)}`]),
        ...(mark.alsoObserved === undefined || !isPlayed ? [] : ['also when observed']),
    ]
}

/** `show barrel`, then `on the floor` when it lies there, and `only if …` when it is there only while a condition holds. */
function shownPhrase(name: string, { showOnFloor, showCondition }: DungeonMark, project: ProjectDocument): string {
    const picture = showOnFloor === true ? `show ${name} on the floor` : `show ${name}`

    return showCondition === undefined ? picture : `${picture} only if ${conditionText(showCondition, project)}`
}

/**
 * What a mark or a step plays: its scene, else its line in `language` between quotation marks. A text gives it one or
 * the other, and the scene is what plays when a project holds both.
 */
function playedPhrases(
    played: { sceneId?: string; line?: Readonly<Record<string, string>> },
    project: ProjectDocument,
    documents: readonly ChapterDocument[],
    language: string,
): string[] {
    const scene = documents.find(document => document.id === played.sceneId)
    const line = played.line?.[language]

    return scene !== undefined ? [`play ${scene.title ?? ''}`] : line === undefined ? [] : [quotedLine(line)]
}

/** What each step does, in the order it plays: its changes, as the tags making them read, then what it plays, and when. */
function everyStepPhrases(everyStep: DungeonEveryStep, project: ProjectDocument, documents: readonly ChapterDocument[], language: string): string[] {
    const changes = everyStep.changes.flatMap(change => {
        const tag = change.type === 'count' ? countTagText(change, project)
            : change.type === 'set' ? `set: ${describeAssignment(change.decisionId, change.valueId, project)}`
                : change.type === 'draw' ? `set: ${describeDraw(change, project)}`
                    : change.type === 'copy' ? `set: ${describeCopy(change, project)}` : null

        // `add: Steps 1` is the phrase `add Steps 1`.
        return tag === null ? [] : [tag.replace(/^(\w+):/, '$1')]
    })

    return [
        ...changes,
        ...playedPhrases(everyStep, project, documents, language),
        ...(everyStep.condition === undefined ? [] : [`only if ${conditionText(everyStep.condition, project)}`]),
    ]
}
