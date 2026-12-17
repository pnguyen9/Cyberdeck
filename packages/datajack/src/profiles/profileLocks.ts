import { readStoredJson, removeStored, writeStoredJson } from '@cyberdeck/stage'
import { pinKey } from './profileKeys'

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
/** PBKDF2 rounds: slow enough to make each try cost, fast enough on a small tablet. */
const ITERATIONS = 100_000
/** More rounds than any PIN carried in a file may ask, which would keep the page busy for ever. */
const MAXIMUM_ITERATIONS = 10_000_000
const SALT_LENGTH = 16
/** The bytes of a PBKDF2-SHA-256 hash, as `hashOf` derives it. */
const HASH_LENGTH = 32

/** What is kept for a locked profile, in the page's storage, beside its settings. */
interface StoredLock {
    /** Base64 of the 16 random bytes salting the hash. */
    salt: string
    /** Base64 of the PBKDF2-SHA-256 of the PIN. */
    hash: string
    iterations: number
    /** Wrong PINs since the last right one. */
    failures: number
    /** When tries are allowed again, in milliseconds since 1970. 0 when they are allowed. */
    waitUntil: number
}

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

interface LockOptions {
    /** The system's time in milliseconds, which a wait after wrong PINs is kept in across reloads. */
    now: () => number
    hasher: PinHasher
    iterations?: number
}

/** Locks kept in a `Storage` (`localStorage`, the desktop page's too), one key per locked profile. */
export function createProfileLocks(getStorage: () => Storage, { now, hasher, iterations = ITERATIONS }: LockOptions): ProfileLocks {
    const read = (profileId: string): StoredLock | null => {
        const value = readStoredJson(getStorage, pinKey(profileId))

        return isStoredLock(value) ? value : null
    }
    /**
     * The PBKDF2-SHA-256 of the PIN, in Base64, salted with the Base64 `salt`. Rejects a salt that is not
     * Base64.
     */
    const hashOf = async (pin: string, salt: string, rounds: number) => toBase64(await hasher.derive(pin, fromBase64(salt), rounds, HASH_LENGTH))
    /** Keeps the lock. False when storage refuses it. */
    const keep = (profileId: string, lock: StoredLock) => writeStoredJson(getStorage, pinKey(profileId), lock)
    const write = (profileId: string, lock: StoredLock) => {
        if (!keep(profileId, lock)) {
            throw new PinNotKeptError()
        }
    }
    /**
     * When tries are allowed again, null when they are. A wait further ahead than the one its wrong PINs
     * earned (the clock was put back) is shortened to that, and kept so.
     */
    const waitUntil = (profileId: string, lock: StoredLock) => {
        const latest = now() + waitSecondsAfter(lock.failures) * 1000

        if (lock.waitUntil > latest) {
            lock.waitUntil = latest
            // Refused, the wait is kept shortened for this page at least.
            keep(profileId, lock)
        }
        return lock.waitUntil > now() ? lock.waitUntil : null
    }

    return {
        isLocked: profileId => read(profileId) !== null,
        set: async (profileId, pin) => {
            if (!isPinShaped(pin)) {
                throw new Error(`A PIN is ${String(PIN_LENGTH)} digits.`)
            }
            const salt = toBase64(hasher.randomBytes(SALT_LENGTH))

            write(profileId, { salt, hash: await hashOf(pin, salt, iterations), iterations, failures: 0, waitUntil: 0 })
        },
        check: async (profileId, pin) => {
            const lock = read(profileId)

            if (lock === null) {
                return { outcome: 'right' }
            }
            const until = waitUntil(profileId, lock)

            if (until !== null) {
                return { outcome: 'wait', until }
            }
            // A salt that cannot be read matches no PIN.
            const hash = isPinShaped(pin) ? await hashOf(pin, lock.salt, lock.iterations).catch(() => null) : null

            if (hash !== null && hash === lock.hash) {
                write(profileId, { ...lock, failures: 0, waitUntil: 0 })
                return { outcome: 'right' }
            }
            const failures = lock.failures + 1

            if (failures >= TRIES_BEFORE_WAIT) {
                const until = now() + waitSecondsAfter(failures) * 1000

                write(profileId, { ...lock, failures, waitUntil: until })
                return { outcome: 'wait', until }
            }
            write(profileId, { ...lock, failures, waitUntil: 0 })
            return { outcome: 'wrong', triesLeft: TRIES_BEFORE_WAIT - failures }
        },
        waitUntil: profileId => {
            const lock = read(profileId)

            return lock === null ? null : waitUntil(profileId, lock)
        },
        remove: profileId => removeStored(getStorage, pinKey(profileId)),
        carried: profileId => {
            const lock = read(profileId)

            return lock === null ? null : { salt: lock.salt, hash: lock.hash, iterations: lock.iterations }
        },
        // Wrong PINs entered elsewhere are not carried: this device counts its own.
        restore: (profileId, lock) => {
            const fields: Partial<CarriedLock> = typeof lock === 'object' && lock !== null ? lock : {}
            const kept = { salt: fields.salt, hash: fields.hash, iterations: fields.iterations, failures: 0, waitUntil: 0 }

            // A salt or hash of another shape would make a profile no PIN opens, nor lets remove.
            if (!isStoredLock(kept) || !Number.isInteger(kept.iterations) || kept.iterations > MAXIMUM_ITERATIONS
        || !isBase64Of(kept.salt, SALT_LENGTH) || !isBase64Of(kept.hash, HASH_LENGTH)) {
                return false
            }
            write(profileId, kept)
            return true
        },
    }
}

/** The wait earned by so many wrong PINs in a row: none below five, then longer with each, up to the last. */
export function waitSecondsAfter(failures: number): number {
    return failures < TRIES_BEFORE_WAIT ? 0 : WAIT_SECONDS[Math.min(failures - TRIES_BEFORE_WAIT, WAIT_SECONDS.length - 1)] ?? WAIT_SECONDS[0]
}

function toBase64(bytes: Uint8Array): string {
    return btoa(String.fromCharCode(...bytes))
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
    return Uint8Array.from(atob(text), character => character.charCodeAt(0))
}

/** Base64, as `toBase64` writes it, of so many bytes. */
function isBase64Of(text: string, length: number): boolean {
    try {
        const bytes = fromBase64(text)

        return bytes.length === length && toBase64(bytes) === text
    } catch {
        return false
    }
}

function isStoredLock(value: unknown): value is StoredLock {
    if (typeof value !== 'object' || value === null) {
        return false
    }
    const lock = value as Record<string, unknown>

    return typeof lock.salt === 'string' && typeof lock.hash === 'string' && typeof lock.iterations === 'number' && lock.iterations > 0
    && typeof lock.failures === 'number' && typeof lock.waitUntil === 'number'
}
