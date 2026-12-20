/**
 * The foes standing in a walk's or a street's framed view: while it shows, each card of the foes' row, `[foes]`, also
 * stands in the view as a sprite, its picture the one its card shows. They stand on the view's floor in the row's order,
 * one at the middle and n at (i + 1) / (n + 1) of the width, each fitting a box that shrinks as more share the width, so
 * that none overlaps another or passes the frame. A character the story brought onto the stage with `[enter]` stands
 * there already, and draws no sprite for its cards.
 */

import { cardKey, cardOf, type CardRef, type StageState } from '@cyberdeck/core'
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
    /** The box its picture fits in, in stage pixels: the largest a sprite is drawn, shrunk when several share the view. */
    maximum: { width: number; height: number }
}

/** Kept between two sprites side by side, so that pictures filling their boxes still do not touch. */
const FOE_SPRITE_GAP = 32

/** How far the box a foe's sprite fits in shrinks for `count` sprites sharing the view: 1 while it has the room. */
function shrinkFor(count: number): number {
    const share = STAGE_WIDTH / (count + 1)

    return Math.min(1, (share - FOE_SPRITE_GAP) / SPRITE_MAXIMUM.width)
}

/**
 * The sprites of the foes' cards, in the row's order, while `inView`: a walk's or a street's framed view shows. None
 * otherwise, and none for the cards of a character standing on the stage.
 */
export function foeSprites(stage: Pick<StageState, 'foes' | 'characters'>, inView: boolean): FoeSprite[] {
    if (!inView) {
        return []
    }
    const entered = new Set(stage.characters.map(onStage => onStage.characterId))
    const standing = stage.foes.filter(foe => !entered.has(foe.characterId))
    const shrink = shrinkFor(standing.length)
    const maximum = { width: SPRITE_MAXIMUM.width * shrink, height: SPRITE_MAXIMUM.height * shrink }

    return standing.map((foe, index) => {
        const card = cardOf(foe)

        return { key: cardKey(card), card, expressionId: foe.expressionId, x: (index + 1) * 100 / (standing.length + 1), maximum }
    })
}
