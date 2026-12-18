import type { StoredNode } from '@cyberdeck/core'

/** What a marker is, a `[forget]` apart from a `[remember]`. */
export type MarkerKind = Exclude<StoredNode['type'], 'page' | 'choice' | 'condition' | 'loop'> | 'forget'

export function markerKindOf(node: Extract<StoredNode, { type: Exclude<MarkerKind, 'forget'> }>): MarkerKind {
    return node.type === 'remember' && node.forget === true ? 'forget' : node.type
}
