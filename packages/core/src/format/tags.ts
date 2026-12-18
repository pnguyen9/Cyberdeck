/** The keywords of the tags that close a block, play a scene and give text a style. */
export const TAG_KEYWORDS = {
    end: 'end',
    play: 'play',
    style: 'style',
} as const

/** A tag as it is written: `[name]` alone, or `[name: argument]`. */
export function tagText(name: string, argument?: string): string {
    return argument === undefined ? `[${name}]` : `[${name}: ${argument}]`
}
