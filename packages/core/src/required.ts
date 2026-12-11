/**
 * The value at a place where the code guarantees one. A missing value there is a bug, so it throws
 * at once.
 */
export function required<Value>(value: Value | null | undefined, what = 'value'): Value {
    if (value === null || value === undefined) {
        throw new Error(`Missing ${what}`)
    }
    return value
}
