import { MAXIMUM_COUNTER_DECIMALS } from './counterNumbers'
import { isRecord } from '../shared/jsonValues'

/**
 * Checks documents that come from outside (a downloaded game) before anything uses them: every
 * field has the expected type, unknown fields are dropped (a newer minor version may add some),
 * and nesting is bounded. Throws a `DocumentError` naming the first faulty field.
 */
export class DocumentError extends Error {
    constructor(readonly path: string, expected: string) {
        super(`${path}: expected ${expected}`)
    }
}

export type Check<Value> = (value: unknown, path: string) => Value

export const string: Check<string> = (value, path) => typeof value === 'string' ? value : fail(path, 'a string')
export const boolean: Check<boolean> = (value, path) => typeof value === 'boolean' ? value : fail(path, 'true or false')
export const finiteNumber: Check<number> = (value, path) => typeof value === 'number' && Number.isFinite(value) ? value : fail(path, 'a number')
export const integer: Check<number> = (value, path) => Number.isSafeInteger(value) ? value as number : fail(path, 'a whole number')
export const percentage: Check<number> = (value, path) =>
    finiteNumber(value, path) >= 0 && (value as number) <= 100 ? (value as number) : fail(path, 'a percentage')
export const duration: Check<number> = (value, path) =>
    finiteNumber(value, path) >= 0 && (value as number) <= 600_000 ? (value as number) : fail(path, 'a duration')

export function fail(path: string, expected: string): never {
    throw new DocumentError(path, expected)
}

export function nullable<Value>(check: Check<Value>): Check<Value | null> {
    return (value, path) => value === null ? null : check(value, path)
}

export function oneOf<const Values extends readonly string[]>(...values: Values): Check<Values[number]> {
    return (value, path) => values.includes(value as string) ? value as Values[number] : fail(path, values.join(' or '))
}

export function array<Value>(check: Check<Value>): Check<Value[]> {
    return (value, path) => Array.isArray(value) ? value.map((item, index) => check(item, `${path}[${String(index)}]`)) : fail(path, 'a list')
}

export function record(value: unknown, path: string): Record<string, unknown> {
    return isRecord(value) ? value : fail(path, 'an object')
}

/** Keeps only the fields of the shape, each checked. */
export function object<Shape extends object>(shape: { [Key in keyof Shape]: Check<Shape[Key]> }): Check<Shape> {
    return (value, path) => {
        const fields = record(value, path)

        return Object.fromEntries(
            Object.entries(shape).map(([key, check]) => [key, (check as Check<unknown>)(fields[key], `${path}.${key}`)]),
        ) as Shape
    }
}

/**
 * The shape's fields, plus a mark that is only ever true when present: `implicit` for a name declared
 * nowhere, `timeout` for the option a timed choice takes when time runs out, `forget` for a memory
 * taken away. Kept apart from the shape, which then never holds it false.
 */
export function withFlag<Shape extends object, Field extends string>(field: Field, check: Check<Shape>): Check<Shape & { [Key in Field]?: true }> {
    return (value, path) => (record(value, path)[field] === true ? { ...check(value, path), [field]: true } : check(value, path))
}

/** Several marks only ever true when present, as `withFlag` keeps one. */
export function withFlags<Shape extends object, Field extends string>(
    fields: readonly Field[],
    check: Check<Shape>,
): Check<Shape & { [Key in Field]?: true }> {
    return fields.reduce<Check<Shape & { [Key in Field]?: true }>>((checked, field) => withFlag(field, checked), check)
}

/** A field kept only when there is one: a later version's, which earlier documents do not have. */
export function withOptional<Shape extends object, Field extends string, Value>(
    field: Field,
    fieldCheck: Check<Value>,
    check: Check<Shape>,
): Check<Shape & { [Key in Field]?: Value }> {
    return (value, path) => {
        const written = record(value, path)[field]

        return written === undefined ? check(value, path) : { ...check(value, path), [field]: fieldCheck(written, `${path}.${field}`) }
    }
}

/** A counter's decimals, kept only when it has some: 1 to the most a counter may count with. */
export function withDecimals<Shape extends object>(check: Check<Shape>): Check<Shape & { decimals?: number }> {
    return (value, path) => {
        const decimals = record(value, path).decimals

        if (decimals === undefined || decimals === 0) {
            return check(value, path)
        }
        return Number.isInteger(decimals) && (decimals as number) > 0 && (decimals as number) <= MAXIMUM_COUNTER_DECIMALS
            ? { ...check(value, path), decimals: decimals as number }
            : fail(`${path}.decimals`, `a number of decimals, 1 to ${String(MAXIMUM_COUNTER_DECIMALS)}`)
    }
}

/** A language code, as a key or a value: letters, then subtags, nothing that could leave a folder. */
export const languageCode: Check<string> = (value, path) =>
    typeof value === 'string' && /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8}){0,3}$/.test(value) ? value : fail(path, 'a language code')

/** An object whose keys are language codes, each value checked. */
export function byLanguage<Value>(check: Check<Value>): Check<Record<string, Value>> {
    return (value, path) =>
        Object.fromEntries(
            Object.entries(record(value, path)).map(([key, item]) => [languageCode(key, `${path} key`), check(item, `${path}.${key}`)]),
        )
}

/** Entries by any key, each checked: identifiers, for instance. */
export function byKey<Value>(check: Check<Value>): Check<Record<string, Value>> {
    return (value, path) => Object.fromEntries(Object.entries(record(value, path)).map(([key, item]) => [key, check(item, `${path}.${key}`)]))
}
