import { normalizeName } from '../format/names'
import { DUNGEON_SOUND_KINDS, type DungeonEveryStep, type DungeonMark, type DungeonSounds, type DungeonView, type StoredDungeon } from '../format/storyFormat'
import type { DungeonDeclaration, EveryStepSentence, MarkSentence, ViewSentence } from '../importer/importTypes'
import { required } from '../shared/required'
import { withWordsIn } from '../format/wordsByLanguage'
import type { NodeStoring } from './importRegistries'
import { storeCondition } from './storeCondition'
import { storeNodes } from './storeNodes'

/** The picture of a character shown in a dungeon's square: the one a file named like the character alone goes to. */
const SHOWN_PICTURE = 'normal'

/**
 * The project's dungeons with those the import draws: a dungeon drawn again under its name replaces the
 * project's, keeping its identifier, and the place names and lines other languages' texts gave it and its marks.
 * A mark or every step this text has play a scene says no line, in any language: it plays one or the other.
 * `language` is the one the text is in, which the names it writes are in.
 */
export function storeDungeons(
    existing: readonly StoredDungeon[],
    declarations: readonly DungeonDeclaration[],
    storing: NodeStoring,
    language: string,
): StoredDungeon[] {
    const dungeons = [...existing]

    for (const declaration of declarations) {
        const index = dungeons.findIndex(dungeon => normalizeName(dungeon.name) === normalizeName(declaration.name))
        const decision = storing.decisions.find(declaration.name)
        const previous = dungeons[index]
        const dungeon: StoredDungeon = {
            id: previous?.id ?? storing.environment.createId(),
            name: declaration.name,
            decisionId: decision.id,
            rows: declaration.rows.map(row => row.squares),
            marks: declaration.marks.map(mark => {
                const previousMark = previous?.marks.find(candidate => candidate.letter === mark.letter)

                return {
                    ...storeMark(mark, storing, wayOut => storing.decisions.findValue(decision, wayOut).id),
                    ...inLanguage('named', previousMark?.named, language, mark.named),
                    ...inLanguage('line', mark.play === undefined ? previousMark?.line : undefined, language, mark.line),
                }
            }),
            ...(declaration.views.length === 0 ? {} : { views: storeViews(declaration.views, storing) }),
            ...(declaration.mapCorner === undefined ? {} : { mapCorner: declaration.mapCorner }),
            ...inLanguage('named', previous?.named, language, declaration.named),
            ...(declaration.wallSet === undefined ? {} : { wallSetId: storing.stage.character(declaration.wallSet).id }),
            ...(typeof declaration.sight === 'number' ? { sight: declaration.sight } : {}),
            ...(typeof declaration.sight === 'string' ? { sightFrom: storing.counters.find(declaration.sight).id } : {}),
            ...(declaration.everyStep === undefined ? {} : {
                everyStep: {
                    ...storeEveryStep(declaration.everyStep, storing),
                    ...inLanguage(
                        'line',
                        declaration.everyStep.play === undefined ? previous?.everyStep?.line : undefined,
                        language,
                        declaration.everyStep.line,
                    ),
                },
            }),
            ...(declaration.sounds === undefined ? {} : { sounds: storeSounds(declaration.sounds, storing) }),
        }

        if (index === -1) {
            dungeons.push(dungeon)
        } else {
            dungeons[index] = dungeon
        }
    }
    return dungeons
}

/**
 * A place's name or a line, as a dungeon, a mark or every step keeps it by language: what the other languages' texts
 * gave with what this text writes, when any.
 */
function inLanguage<Key extends 'named' | 'line'>(
    key: Key,
    previous: Readonly<Record<string, string>> | undefined,
    language: string,
    written: string | undefined,
): Partial<Record<Key, Record<string, string>>> {
    const texts = withWordsIn(previous, language, written)

    return texts === undefined ? {} : { [key]: texts } as Partial<Record<Key, Record<string, string>>>
}

/** Views, each square and facing once: a later sentence for the same replaces the earlier. Each picture is a background. */
function storeViews(views: readonly ViewSentence[], storing: NodeStoring): DungeonView[] {
    const byPlace = new Map(views.map(view => [`${view.square} ${view.facing}`, view]))

    return [...byPlace.values()].map(view => ({ square: view.square, facing: view.facing, backgroundId: storing.stage.background(view.picture).id }))
}

/** The character a mark shows standing in its squares, its one picture named like it: `barrel.png`. */
function shownCharacter(name: string, storing: NodeStoring): string {
    const character = storing.stage.character(name)

    storing.stage.expression(character, SHOWN_PICTURE)
    return character.id
}

/** The scene a sentence plays, by its identifier: `checkReferences` made sure it is known. */
function sceneIdOf(scene: string, storing: NodeStoring): string {
    return required(storing.sceneIds.get(normalizeName(scene)), `scene ${scene}`)
}

function storeEveryStep(sentence: EveryStepSentence, storing: NodeStoring): DungeonEveryStep {
    return {
        changes: storeNodes(sentence.changes, storing),
        ...(sentence.play === undefined ? {} : { sceneId: sceneIdOf(sentence.play, storing) }),
        ...(sentence.condition === undefined ? {} : { condition: storeCondition(sentence.condition, storing) }),
    }
}

/** A dungeon's sounds, each one of the project's, made when the project has none of that name. */
function storeSounds(sounds: DungeonSounds, storing: NodeStoring): DungeonSounds {
    return Object.fromEntries(DUNGEON_SOUND_KINDS.flatMap(kind => {
        const sound = sounds[kind]

        return sound === undefined ? [] : [[kind, storing.stage.soundEffect(sound).id]]
    }))
}

function storeMark(mark: MarkSentence, storing: NodeStoring, wayOutValueId: (wayOut: string) => string): DungeonMark {
    const lockedUntil = mark.lockedUntil === undefined ? {} : { lockedUntil: storeCondition(mark.lockedUntil, storing) }

    return {
        letter: mark.letter,
        ...(mark.play === undefined ? {} : { sceneId: sceneIdOf(mark.play, storing) }),
        ...(mark.once === undefined ? {} : { once: true }),
        ...(mark.condition === undefined ? {} : { condition: storeCondition(mark.condition, storing) }),
        ...(mark.door === undefined ? {} : { door: lockedUntil }),
        ...(mark.wayOut === undefined ? {} : { wayOutValueId: wayOutValueId(mark.wayOut) }),
        ...(mark.show === undefined ? {} : { showCharacterId: shownCharacter(mark.show, storing) }),
        ...(mark.show === undefined || mark.showCondition === undefined ? {} : { showCondition: storeCondition(mark.showCondition, storing) }),
        ...(mark.showOnFloor === undefined ? {} : { showOnFloor: true }),
        ...(mark.onMap === undefined ? {} : { onMap: true }),
        ...(mark.observed === undefined ? {} : { observed: true }),
        ...(mark.alsoObserved === undefined ? {} : { alsoObserved: true }),
    }
}
