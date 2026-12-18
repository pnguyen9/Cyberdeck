/**
 * The PIN a profile may be locked with: four digits Datajack asks for before opening the profile, and
 * again before exporting it, erasing its saves or progress, renaming, moving or removing it, or
 * changing its PIN. Only a salted hash is kept, never the digits. The profile's data is not
 * encrypted: the PIN keeps people using Datajack out, not the browser's tools.
 */
export const PIN_LENGTH = 4
/** Wrong PINs in a row before a wait. */
export const TRIES_BEFORE_WAIT = 5
/**
 * The waits, in seconds: after the fifth wrong PIN in a row, then after each further one. Past the
 * end of the list, the last wait is kept.
 */
export const WAIT_SECONDS = [30, 60, 300, 900] as const
const PIN_PATTERN = new RegExp(`^[0-9]{${String(PIN_LENGTH)}}$`)

/** A PIN as a profile file carries it: its salted hash, never its digits. */
export interface CarriedLock {
    salt: string
    hash: string
    iterations: number
}

export type PinCheck =
    | { outcome: 'right' }
    | { outcome: 'wrong'; triesLeft: number }
    /** Too many wrong PINs: none is even read until then. */
    | { outcome: 'wait'; until: number }

export interface ProfileLocks {
    isLocked: (profileId: string) => boolean
    /** Locks the profile with a PIN, or changes its PIN. Throws `PinNotKeptError` when storage refuses it. */
    set: (profileId: string, pin: string) => Promise<void>
    /** Throws `PinNotKeptError` when storage refuses to keep the count of wrong PINs. */
    check: (profileId: string, pin: string) => Promise<PinCheck>
    /** When tries are allowed again. Null when they are allowed. */
    waitUntil: (profileId: string) => number | null
    /** Unlocks the profile, or forgets the lock of a profile removed. */
    remove: (profileId: string) => void
    /** The profile's PIN, to carry in a profile file. Null without one. */
    carried: (profileId: string) => CarriedLock | null
    /**
     * Locks the profile with a PIN carried in a profile file. False, with nothing kept, when the PIN
     * cannot be read. Throws `PinNotKeptError` when storage refuses it.
     */
    restore: (profileId: string, lock: unknown) => boolean
}

/**
 * Storage refused to keep the lock: full or blocked. The PIN is not set, the count of wrong PINs not
 * kept, or a carried PIN not restored.
 */
export class PinNotKeptError extends Error {
    constructor() {
        super('The PIN could not be kept: storage refused it.')
        this.name = 'PinNotKeptError'
    }
}

/** Four digits, nothing else. */
export function isPinShaped(pin: string): boolean {
    return PIN_PATTERN.test(pin)
}

/** What hashing a PIN takes from the platform. */
export interface PinHasher {
    /** So many random bytes, to salt a new PIN with. */
    randomBytes: (length: number) => Uint8Array<ArrayBuffer>
    /** The PBKDF2-SHA-256 of `secret`, `length` bytes long. */
    derive: (secret: string, salt: Uint8Array<ArrayBuffer>, iterations: number, length: number) => Promise<Uint8Array>
}

/** The wait earned by so many wrong PINs in a row: none below five, then longer with each, up to the last. */
export function waitSecondsAfter(failures: number): number {
    return failures < TRIES_BEFORE_WAIT ? 0 : WAIT_SECONDS[Math.min(failures - TRIES_BEFORE_WAIT, WAIT_SECONDS.length - 1)] ?? WAIT_SECONDS[0]
}
