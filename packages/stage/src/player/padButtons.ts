import type { WalkCommand } from '@cyberdeck/core'
import type { PlayerAction } from '../input/bindings'
import type { Messages } from '../i18n/messages'
import type { PadButton } from './useSceneMotion'

/** The action whose keys each movement button shares. */
const PAD_ACTIONS: Readonly<Record<WalkCommand, PlayerAction>> = {
    forward: 'walkForward',
    back: 'walkBack',
    turnLeft: 'turnLeft',
    turnRight: 'turnRight',
}

const GLYPHS: Readonly<Record<WalkCommand, string>> = { forward: '▲', turnLeft: '↶', turnRight: '↷', back: '▼' }

/** A button's tooltip: what it does, and the key that does it too when there is one. */
export function padTitle(action: string, key: string, messages: Pick<Messages['player'], 'padButtonTitle'>): string {
    return key === '' ? action : messages.padButtonTitle({ action, key })
}

/**
 * The movement buttons beside a walk's or a street's view, in the order given: each with its glyph, its name for screen
 * readers, the key that does the same (`keyOf`, empty for none) and its tooltip naming it.
 */
export function padButtons(
    labels: Readonly<Partial<Record<WalkCommand, string>>>,
    keyOf: (action: PlayerAction) => string,
    messages: Pick<Messages['player'], 'padButtonTitle'>,
): PadButton[] {
    return (Object.entries(labels) as [WalkCommand, string][]).map(([command, label]) => {
        const key = keyOf(PAD_ACTIONS[command])

        return { command, glyph: GLYPHS[command], label, title: padTitle(label, key, messages), key }
    })
}
