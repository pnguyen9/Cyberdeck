/**
 * A story that cannot be played on: `storyLoops` when it loops without showing any page or choice. Its
 * message names the code, for code and tests; the player words the problem.
 */
export class RuntimeError extends Error {
    constructor(readonly code: 'storyLoops') {
        super(`Story stopped: ${code}`)
        this.name = 'RuntimeError'
    }
}
