import type { DungeonSoundKind, StoredDungeon, WalkOutcome } from '@cyberdeck/core'

/** The moment each outcome of a move sounds, if the dungeon gives that moment a sound: a turn is silent. */
const OUTCOME_SOUNDS: Readonly<Record<WalkOutcome, DungeonSoundKind | null>> = { stepped: 'step', turned: null, bumped: 'bump', locked: 'bump', opened: 'door' }

/** The dungeon's own sound for what a move did, `[step sound: footstep]`; null where it gives none, as a walk is silent by default. */
export function walkSound(outcome: WalkOutcome, dungeon: Pick<StoredDungeon, 'sounds'>): string | null {
    const moment = OUTCOME_SOUNDS[outcome]

    return moment === null ? null : dungeon.sounds?.[moment] ?? null
}
