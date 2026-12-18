/** Guards for values read as JSON from storage or from a file, whose shape nothing vouches for. */

/** An object holding fields: neither null nor a list. */
export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The fields of an object, or none for anything else: each field is then checked on its own. */
export function fieldsOf(value: unknown): Record<string, unknown> {
    return isRecord(value) ? value : {}
}

export function isString(value: unknown): value is string {
    return typeof value === 'string'
}
