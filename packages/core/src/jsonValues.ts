/** Guards for values read as JSON from storage or from a file, whose shape nothing vouches for. */

/** An object holding fields: neither null nor a list. */
export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isString(value: unknown): value is string {
    return typeof value === 'string'
}
