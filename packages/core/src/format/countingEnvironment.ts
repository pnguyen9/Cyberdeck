import type { Environment } from './storyFormat'

/**
 * An environment that reads no clock: identifiers `id-1`, `id-2`… (or after another prefix) and one
 * date throughout, for documents that must come out the same each time, as tests compare them. A
 * prefix of its own keeps the identifiers apart from those another counting environment made.
 */
export function countingEnvironment(
    { date = '2026-01-01T00:00:00.000Z', idPrefix = 'id' }: { date?: string; idPrefix?: string } = {},
): Environment {
    let count = 0

    return {
        createId: () => {
            count += 1
            return `${idPrefix}-${String(count)}`
        },
        now: () => date,
    }
}
