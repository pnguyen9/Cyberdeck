import type { LeftOutReason } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { messagesIn } from './messages'

/** Why a part of the CSS is left out, in the editor's language. */
export function cssReasonText(why: LeftOutReason, locale: Locale): string {
    const reasons = messagesIn(locale).cssReason

    switch (why.code) {
        case 'fontSize':
            return reasons.fontSize({ maximum: why.maximum })
        case 'spacingUnit':
            return reasons.spacingUnit({ property: why.property })
        case 'edgeSize':
            return reasons.edgeSize({ edge: why.edge, maximum: why.maximum })
        default:
            return reasons[why.code]
    }
}
