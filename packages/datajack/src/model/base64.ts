const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const PADDING = '='
const BITS_PER_CHARACTER = 6
const BITS_PER_BYTE = 8
const CHARACTER_MASK = 0b111111
const BYTE_MASK = 0xff
/** Keeps the bits waiting for the next byte, which are never more than 14, from growing past them. */
const PENDING_MASK = 0xffff

/** Base64 of the bytes, padded with `=` to a multiple of four characters. */
export function toBase64(bytes: Uint8Array): string {
    let text = ''
    let pending = 0
    let pendingBits = 0

    for (const byte of bytes) {
        pending = (pending << BITS_PER_BYTE) | byte
        pendingBits += BITS_PER_BYTE

        while (pendingBits >= BITS_PER_CHARACTER) {
            pendingBits -= BITS_PER_CHARACTER
            text += ALPHABET.charAt((pending >> pendingBits) & CHARACTER_MASK)
        }
        pending &= (1 << pendingBits) - 1
    }

    if (pendingBits > 0) {
        text += ALPHABET.charAt((pending << (BITS_PER_CHARACTER - pendingBits)) & CHARACTER_MASK)
    }
    return text.padEnd(Math.ceil(text.length / 4) * 4, PADDING)
}

/** The bytes of Base64 text, throwing on a character outside the Base64 alphabet or misplaced padding. */
export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
    const digits = text.replace(/=+$/u, '')
    const bytes: number[] = []
    let pending = 0
    let pendingBits = 0

    if (text.length % 4 !== 0 || text.length - digits.length > 2) {
        throw new SyntaxError('Not Base64: its length or padding is wrong.')
    }

    for (const character of digits) {
        const value = ALPHABET.indexOf(character)

        if (value < 0) {
            throw new SyntaxError(`Not Base64: "${character}" is outside its alphabet.`)
        }
        pending = ((pending << BITS_PER_CHARACTER) | value) & PENDING_MASK
        pendingBits += BITS_PER_CHARACTER

        if (pendingBits >= BITS_PER_BYTE) {
            pendingBits -= BITS_PER_BYTE
            bytes.push((pending >> pendingBits) & BYTE_MASK)
        }
    }
    return Uint8Array.from(bytes)
}
