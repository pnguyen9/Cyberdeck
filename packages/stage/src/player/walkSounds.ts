import type { DungeonSoundKind, StoredDungeon, WalkOutcome } from '@cyberdeck/core'
import type { Cues } from './useCues'

/** The moment each outcome of a move sounds, if the dungeon gives that moment a sound: a turn is silent. */
const OUTCOME_SOUNDS: Readonly<Record<WalkOutcome, DungeonSoundKind | null>> = { stepped: 'step', turned: null, bumped: 'bump', locked: 'bump', opened: 'door' }

/** The dungeon's own sound for what a move did, `[step sound: footstep]`; null where it gives none, as a walk is silent by default. */
export function walkSound(outcome: WalkOutcome, dungeon: Pick<StoredDungeon, 'sounds'>): string | null {
    const moment = OUTCOME_SOUNDS[outcome]

    return moment === null ? null : dungeon.sounds?.[moment] ?? null
}

/** Plays the dungeon's own sound for what a move did, where it gives one. */
export function hearWalk(cues: Pick<Cues, 'playCues'>, outcome: WalkOutcome, dungeon: Pick<StoredDungeon, 'sounds'>) {
    const soundId = walkSound(outcome, dungeon)

    if (soundId !== null) {
        cues.playCues([{ type: 'sound', soundId }])
    }
}
