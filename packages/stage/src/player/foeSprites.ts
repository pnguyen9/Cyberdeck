/**
 * The foes standing in a walk's or a street's framed view: while it shows, each card of the foes' row, `[foes]`, also
 * stands in the view as a sprite, its picture the one its card shows. They stand on the view's floor in the row's order,
 * sharing the width by their sizes: a foe of the usual size takes one share, a boss `drawn twice as large` two, with
 * half a share kept at either side, so that n foes of the usual size stand at (i + 1) / (n + 1) of the width. Each
 * fits a box that shrinks as more share the width, grown by its size, so that none overlaps another, passes the frame
 * or reaches up behind the foes' cards along the top of the view. A character the story brought onto the stage with `[enter]`
 * stands there already, and draws no sprite for its cards.
 */

import { cardKey, cardOf, type CardRef, type StageCatalog, type StageState } from '@cyberdeck/core'
import { STAGE_WIDTH } from '../shared/textboxLayout'
import { SPRITE_MAXIMUM } from './stageDrawing'

/** A foe's card standing in the view as a sprite. */
export interface FoeSprite {
    /** Its card's `cardKey`, `moth/A`: the effects and the highlight aimed at that card find its sprite by it. */
    key: string
    card: CardRef
    expressionId: string
    /** Its middle, in percent of the view's width. */
    x: number
    /**
     * The box its picture fits in, in stage pixels, before `size` grows it: the largest a sprite is drawn, shrunk when
     * several share the view, and no taller than `FOE_TALLEST` once grown.
     */
    maximum: { width: number; height: number }
    /** How many times as large its picture is drawn, fitted to `maximum`, grown from its feet: `drawn twice as large`. */
    size: number
}

/** Kept between two sprites side by side, so that pictures filling their boxes still do not touch. */
const FOE_SPRITE_GAP = 32

/** The tallest a foe stands, grown or not, in stage pixels: under the foes' cards along the top of the view. */
const FOE_TALLEST = 740

/** How far the box of a foe of the usual size shrinks for one share of the width: 1 while it has the room. */
function shrinkFor(share: number): number {
    return Math.min(1, (share - FOE_SPRITE_GAP) / SPRITE_MAXIMUM.width)
}

/**
 * The sprites of the foes' cards, in the row's order, while `inView`: a walk's or a street's framed view shows. None
 * otherwise, and none for the cards of a character standing on the stage. `sizeOf` gives a character's size, 1 unless
 * its stats say `drawn … times as large`.
 */
export function foeSprites(stage: Pick<StageState, 'foes' | 'characters'>, inView: boolean, sizeOf: StageCatalog['foeSize']): FoeSprite[] {
    if (!inView) {
        return []
    }
    const entered = new Set(stage.characters.map(onStage => onStage.characterId))
    const standing = stage.foes.filter(foe => !entered.has(foe.characterId)).map(foe => ({ foe, size: sizeOf(foe.characterId) }))
    const shares = standing.reduce((sum, sprite) => sum + sprite.size, 0) + 1
    const shrink = shrinkFor(STAGE_WIDTH / shares)
    let before = 0.5

    return standing.map(({ foe, size }) => {
        const card = cardOf(foe)
        const middle = (before + size / 2) * 100 / shares

        before += size
        return {
            key: cardKey(card),
            card,
            expressionId: foe.expressionId,
            x: middle,
            maximum: { width: SPRITE_MAXIMUM.width * shrink, height: Math.min(SPRITE_MAXIMUM.height * shrink, FOE_TALLEST / size) },
            size,
        }
    })
}
