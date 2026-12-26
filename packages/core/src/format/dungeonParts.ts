/** The parts of a stored dungeon that hold nothing of the story: the ways to face, its drawn views and its sounds. */

/** The ways the party may face in a dungeon, north being the top of the map, in the order turning right goes. */
export const WALK_FACINGS = ['north', 'east', 'south', 'west'] as const
export type WalkFacing = typeof WALK_FACINGS[number]

/** A picture drawn by the author for what the party sees from a square, facing one way: a background of the project. */
export interface DungeonView {
    /** The square as authors write it, `4,2`. */
    square: string
    facing: WalkFacing
    backgroundId: string
}

/** The moments a dungeon may give a sound of its own: a step, a bump into rock or a locked door, a door opening. */
export const DUNGEON_SOUND_KINDS = ['step', 'bump', 'door'] as const
export type DungeonSoundKind = typeof DUNGEON_SOUND_KINDS[number]
/** The directive giving a dungeon's sound for each moment: `step sound`, `bump sound`, `door sound`. */
export const DUNGEON_SOUND_DIRECTIVES: Readonly<Record<DungeonSoundKind, string>> = {
    step: 'step sound',
    bump: 'bump sound',
    door: 'door sound',
}
/** The sound a dungeon gives a moment, by the moment: a sound of the project. */
export type DungeonSounds = Partial<Record<DungeonSoundKind, string>>
