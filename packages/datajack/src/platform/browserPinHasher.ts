import type { PinHasher } from '../profiles/profileLocks'

/** Hashing a PIN with the page's Web Crypto. */
export const browserPinHasher: PinHasher = {
    randomBytes: length => crypto.getRandomValues(new Uint8Array(length)),
    derive: async (secret, salt, iterations, length) => {
        const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits'])
        const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, length * 8)

        return new Uint8Array(bits)
    },
}
