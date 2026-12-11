/**
 * Whether the page called a channel with what its handler takes: one argument per parameter after
 * the event, each a string, null, bytes or a list of strings. A handler's `length` counts the event
 * and then its parameters.
 */
export function areChannelArguments(parameters: readonly unknown[], handlerLength: number): boolean {
    return parameters.length === handlerLength - 1 && parameters.every(isPlainArgument)
}

function isPlainArgument(value: unknown): boolean {
    return typeof value === 'string' || value === null || value instanceof Uint8Array
    || (Array.isArray(value) && value.every(item => typeof item === 'string'))
}
