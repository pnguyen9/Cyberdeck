import { normalizeName } from '../format/names'
import type { DungeonMark, StoredDungeon } from '../format/storyFormat'
import type { DungeonDeclaration, MarkSentence } from '../importer/importTypes'
import { required } from '../shared/required'
import type { NodeStoring } from './importRegistries'
import { storeCondition } from './storeCondition'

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
        }

        if (index === -1) {
            dungeons.push(dungeon)
        } else {
            dungeons[index] = dungeon
        }
    }
    return dungeons
}

function storeMark(mark: MarkSentence, storing: NodeStoring, wayOutValueId: (wayOut: string) => string): DungeonMark {
    const lockedUntil = mark.lockedUntil === undefined ? {} : { lockedUntil: storeCondition(mark.lockedUntil, storing) }

    return {
        letter: mark.letter,
        ...(mark.play === undefined ? {} : { sceneId: required(storing.sceneIds.get(normalizeName(mark.play)), `scene ${mark.play}`) }),
        ...(mark.once === undefined ? {} : { once: true }),
        ...(mark.condition === undefined ? {} : { condition: storeCondition(mark.condition, storing) }),
        ...(mark.door === undefined ? {} : { door: lockedUntil }),
        ...(mark.wayOut === undefined ? {} : { wayOutValueId: wayOutValueId(mark.wayOut) }),
    }
}
