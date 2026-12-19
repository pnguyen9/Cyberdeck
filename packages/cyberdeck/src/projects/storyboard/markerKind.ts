import type { StoredNode } from '@cyberdeck/core'

/**
 * The markers whose line is their tag as written, `walk: Undercroft from S facing south`: the tag already says what
 * the marker is.
 */
const WRITTEN_AS_TAGS = ['askNumber', 'askCode', 'walk', 'stopWalking', 'placeParty', 'observe', 'gauge', 'list', 'take', 'grid'] as const

type WrittenAsTag = typeof WRITTEN_AS_TAGS[number]

/** What a marker is, a `[forget]` apart from a `[remember]`. */
export type MarkerKind = Exclude<StoredNode['type'], 'page' | 'choice' | 'condition' | 'loop'> | 'forget'

export function markerKindOf(node: Extract<StoredNode, { type: Exclude<MarkerKind, 'forget'> }>): MarkerKind {
    return node.type === 'remember' && node.forget === true ? 'forget' : node.type
}

export function isWrittenAsTag(kind: MarkerKind): kind is WrittenAsTag {
    return (WRITTEN_AS_TAGS as readonly MarkerKind[]).includes(kind)
}
