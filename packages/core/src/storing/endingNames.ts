import { normalizeName } from '../format/names'
import type { Ending } from '../format/storyFormat'
import type { StoryNode } from '../importer/importTypes'

/** Endings with what players read of them in a language, as `[ending: Name = shown as]` says. */
export function withEndingNames(endings: readonly Ending[], nodes: readonly StoryNode[], language: string): Ending[] {
    const shownAs = new Map(
        nodes.flatMap(node =>
            node.type === 'ending' && node.shownAs !== undefined ? [[normalizeName(node.name), node.shownAs] as const] : []),
    )

    return endings.map(ending => {
        const name = shownAs.get(normalizeName(ending.name))

        return name === undefined ? ending : { ...ending, translations: { ...ending.translations, [language]: name } }
    })
}
