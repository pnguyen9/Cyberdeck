import type { PictureTurn } from '../format/storyFormat'
import { DEFAULT_TURN_MS } from '../format/pictureTurnWords'
import { required } from '../shared/required'

/**
 * The picture and its turnover in `{Drawn} flip 0.4s wait`. Null when the words do not end in a
 * turnover: a picture named `flip` alone stays a picture.
 */
export function readPictureTurn(text: string): { expression: string; turn: PictureTurn } | null {
    const turned = /^(.+?)\s+flip(?:\s+(\d+(?:\.\d+)?)(s|ms))?(\s+wait)?$/i.exec(text)

    if (turned === null) {
        return null
    }
    const durationMs =
        turned[2] === undefined ? DEFAULT_TURN_MS : Number(turned[2]) * (required(turned[3]).toLowerCase() === 's' ? 1000 : 1)

    return {
        expression: required(turned[1]),
        turn: { durationMs, ...(turned[4] === undefined ? {} : { wait: true as const }) },
    }
}
