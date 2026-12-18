/** Whether the value is one of the list's, narrowed to their type when it is. */
export function isOneOf<Item>(list: readonly Item[], value: unknown): value is Item {
    return (list as readonly unknown[]).includes(value)
}
