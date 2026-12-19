import type { StoredDungeon, WalkOutcome } from '@cyberdeck/core'
import type { MadeSound } from './audioPort'

/** The moment each outcome of a move sounds, as the engine makes it or the dungeon gives it: a turn is silent. */
const OUTCOME_SOUNDS: Readonly<Record<WalkOutcome, MadeSound | null>> = { stepped: 'step', turned: null, bumped: 'bump', locked: 'bump', opened: 'door' }

/** What a move sounds like: the dungeon's own sound for that moment, `[step sound: footstep]`, else the engine's. Null for none. */
export function walkSound(outcome: WalkOutcome, dungeon: Pick<StoredDungeon, 'sounds'>): { soundId: string } | { made: MadeSound } | null {
    const made = OUTCOME_SOUNDS[outcome]
    const soundId = made === null ? undefined : dungeon.sounds?.[made]

    return soundId !== undefined ? { soundId } : made === null ? null : { made }
}
