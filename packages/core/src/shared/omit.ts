/** A shallow copy of the object without the given keys. */
export function omit<Value extends object, Key extends keyof Value>(value: Value, ...keys: readonly Key[]): Omit<Value, Key> {
    return entriesWithout(value, keys) as Omit<Value, Key>
}

/** A copy of the record without the entry at this key. */
export function withoutEntry<Item>(record: Readonly<Record<string, Item>>, key: string): Record<string, Item> {
    return entriesWithout(record, [key])
}

function entriesWithout<Item>(value: Readonly<Record<string, Item>> | object, keys: readonly PropertyKey[]): Record<string, Item> {
    return Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key)))
}
