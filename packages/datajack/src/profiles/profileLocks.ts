import { readStoredJson, removeStored, writeStoredJson } from '@cyberdeck/stage'
import { pinKey } from '../model/profileKeys'
import {
    isPinShaped,
    PIN_LENGTH,
    PinNotKeptError,
    TRIES_BEFORE_WAIT,
    waitSecondsAfter,
    type CarriedLock,
    type PinHasher,
    type ProfileLocks,
} from '../model/profileLocks'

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
