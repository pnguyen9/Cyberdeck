import { framedStyle } from './framedLayout'
import type { PlayerLayout } from './usePlayerLayout'

/**
 * The style of the interface's stage: its size, drawn at the interface's scale over the stage's own `scale`, and the
 * layout's places as the CSS variables its parts' styles read.
 */
export function screenStyle(layout: PlayerLayout, scale: number): Record<string, string | number> {
    const { width, height } = layout.interfaceStage.value
    const { paddingTop, paddingBottom, bottom, leading } = layout.boxSpacing.value
    const { above, below } = layout.partyRoom.value

    return {
        'width': `${String(width)}px`,
        'height': `${String(height)}px`,
        'transform': `translate(-50%, -50%) scale(${String(scale * layout.interfaceScale.value)})`,
        '--text-scale': layout.textScale.value,
        '--quick-menu-top': `${String(layout.quickMenuTop.value)}px`,
        '--quick-menu-top-left': `${String(layout.quickMenuTopLeft.value)}px`,
        '--box-padding-top': `${String(paddingTop)}px`,
        '--box-padding-bottom': `${String(paddingBottom)}px`,
        '--box-bottom': `${String(bottom)}px`,
        '--box-leading': leading,
        '--message-height': `${String(layout.messageHeight.value)}px`,
        '--text-box-lines-height': `${String(layout.textBoxLinesHeight.value)}px`,
        '--box-width': `${String(layout.boxWidth.value)}px`,
        '--party-above': `${String(above)}px`,
        '--party-below': `${String(below)}px`,
        '--leave-button-clearance': `${String(layout.leaveButtonClearance.value)}px`,
        ...framedStyle(layout.framed.value, layout.columnTextScale.value),
    }
}
