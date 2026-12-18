/**
 * Message keys name a directive with its spaces written as hyphens, `fade out` being `fade-out`, since a key holds no
 * space. A directive written with hyphens in a story is no directive at all, so it has no message.
 */
export function directiveMessage<Message>(messagesByKey: Readonly<Record<string, Message>>, directive: string): Message | undefined {
    const key = directive.replaceAll(' ', '-')

    return !directive.includes('-') && Object.hasOwn(messagesByKey, key) ? messagesByKey[key] : undefined
}
