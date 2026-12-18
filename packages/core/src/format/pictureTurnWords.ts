import type { PictureTurn } from './storyFormat'

/** How long a picture takes to turn over when the tag does not say. */
export const DEFAULT_TURN_MS = 400

/** A turnover as a tag writes it: `flip`, its time unless the usual one, `wait` if the text waits. */
export function pictureTurnWords(turn: PictureTurn | undefined): string {
    if (turn === undefined) {
        return ''
    }
    return ['flip', turn.durationMs === DEFAULT_TURN_MS ? '' : `${String(turn.durationMs / 1000)}s`, turn.wait === true ? 'wait' : '']
        .filter(word => word !== '')
        .join(' ')
}
