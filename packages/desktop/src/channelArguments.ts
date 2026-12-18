/**
 * Whether the page called a channel with what its handler takes: one argument per parameter after
 * the event, each a string, null, bytes or a list of strings. A handler's `length` counts the event
 * and then its parameters; a handler that takes no parameter may leave out the event as well, so a
 * length of 0 or 1 both mean no arguments.
 */
export function areChannelArguments(parameters: readonly unknown[], handlerLength: number): boolean {
    return parameters.length === Math.max(handlerLength - 1, 0) && parameters.every(isPlainArgument)
}

function isPlainArgument(value: unknown): boolean {
    return typeof value === 'string' || value === null || value instanceof Uint8Array
        || (Array.isArray(value) && value.every(item => typeof item === 'string'))
}
