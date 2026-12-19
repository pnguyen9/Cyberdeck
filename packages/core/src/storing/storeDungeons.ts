import { normalizeName } from '../format/names'
import { DUNGEON_SOUND_KINDS, type DungeonEveryStep, type DungeonMark, type DungeonSounds, type DungeonView, type StoredDungeon } from '../format/storyFormat'
import type { DungeonDeclaration, EveryStepSentence, MarkSentence, ViewSentence } from '../importer/importTypes'
import { required } from '../shared/required'
import type { NodeStoring } from './importRegistries'
import { storeCondition } from './storeCondition'
import { storeNodes } from './storeNodes'

/** The picture of a character shown in a dungeon's square: the one a file named like the character alone goes to. */
const SHOWN_PICTURE = 'normal'

/**
 * The project's dungeons with those the import draws: a dungeon drawn again under its name replaces the
 * project's, keeping its identifier.
 */
export function storeDungeons(
    existing: readonly StoredDungeon[],
    declarations: readonly DungeonDeclaration[],
    storing: NodeStoring,
): StoredDungeon[] {
    const dungeons = [...existing]

    for (const declaration of declarations) {
        const index = dungeons.findIndex(dungeon => normalizeName(dungeon.name) === normalizeName(declaration.name))
        const decision = storing.decisions.find(declaration.name)
        const dungeon: StoredDungeon = {
            id: dungeons[index]?.id ?? storing.environment.createId(),
            name: declaration.name,
            decisionId: decision.id,
            rows: declaration.rows.map(row => row.squares),
            marks: declaration.marks.map(mark => storeMark(mark, storing, wayOut => storing.decisions.findValue(decision, wayOut).id)),
            ...(declaration.views.length === 0 ? {} : { views: storeViews(declaration.views, storing) }),
            ...(declaration.mapCorner === undefined ? {} : { mapCorner: declaration.mapCorner }),
            ...(declaration.wallSet === undefined ? {} : { wallSetId: storing.stage.character(declaration.wallSet).id }),
            ...(typeof declaration.sight === 'number' ? { sight: declaration.sight } : {}),
            ...(typeof declaration.sight === 'string' ? { sightFrom: storing.counters.find(declaration.sight).id } : {}),
            ...(declaration.everyStep === undefined ? {} : { everyStep: storeEveryStep(declaration.everyStep, storing) }),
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
        ...(sentence.line === undefined ? {} : { line: sentence.line }),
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
        ...(mark.line === undefined ? {} : { line: mark.line }),
        ...(mark.onMap === undefined ? {} : { onMap: true }),
    }
}
