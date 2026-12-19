/** The index `step` places along a list of `count` from `index`, going on from the other end past either end. */
export function wrappedIndex(index: number, step: number, count: number): number {
    return (((index + step) % count) + count) % count
}
