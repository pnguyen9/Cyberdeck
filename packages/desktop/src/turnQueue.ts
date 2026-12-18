/** Operations on the same files run one at a time: what both desktop builds' file stores rely on. */

/** Runs an operation once every operation given before it has settled, and answers with its own result. */
export type TurnQueue = <Result>(operation: () => Promise<Result>) => Promise<Result>

/** Operations one after another, in the order given; one failing leaves the next ones to run. */
export function createTurnQueue(): TurnQueue {
    let queue: Promise<unknown> = Promise.resolve()

    return operation => {
        const result = queue.then(operation)

        queue = result.catch(() => undefined)
        return result
    }
}
