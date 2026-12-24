import { describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { messagesIn } from '../src/i18n/messages'
import type { PartyCard } from '../src/player/partyCards'
import { usePartyOrder } from '../src/player/usePartyOrder'

function card(characterId: string): PartyCard {
    const name = characterId.charAt(0).toUpperCase() + characterId.slice(1)

    return {
        characterId,
        key: characterId,
        name,
        pictureName: name,
        imageUrl: null,
        initial: name.charAt(0),
        gauges: [],
        layers: {} as PartyCard['layers'],
        pictureStyle: {},
    }
}

/** How wide each card stands on a line, in the window's pixels, from the left edge: the card at 150 is the second. */
const CARD_WIDTH = 100

/**
 * The party's cards as the stage would show them, side by side on one line, drawn at half size, following each order
 * set, and the card focused last. For the arrows, they stand in lines of `columns` cards, all on one line unless told.
 */
function partyOrderOf(...characterIds: string[]) {
    return partyOrderIn(characterIds.length, characterIds)
}

function partyOrderIn(columns: number, characterIds: readonly string[]) {
    const cards = shallowRef(characterIds.map(card))
    const focused: string[] = []
    const keyAt = (pointX: number) => cards.value[Math.floor(pointX / CARD_WIDTH)]?.key ?? null
    const order = usePartyOrder({
        cards: () => cards.value,
        reorder: ordered => {
            cards.value = ordered.map(characterId => card(characterId))
        },
        focusCard: key => focused.push(key),
        cardAt: (pointX, pointY, except) => (pointY < 0 || pointY > CARD_WIDTH || keyAt(pointX) === except ? null : keyAt(pointX)),
        scale: () => 0.5,
        cardBoxes: () => cards.value.map((_shown, place) => ({
            left: (place % columns) * CARD_WIDTH,
            top: Math.floor(place / columns) * 200,
            width: CARD_WIDTH,
            height: 180,
        })),
        messages: () => messagesIn('en').player,
    })
    const names = () => cards.value.map(shown => shown.key)
    const press = (key: string, isRepeat = false) => order.pressKey({ key, isRepeat })
    const pointer = (pointerId: number, pointX: number, pointY = 50) => ({ pointerId, x: pointX, y: pointY })
    const finger = (pointerId: number, pointX: number, pointY = 50) => ({ ...pointer(pointerId, pointX, pointY), isTouch: true })

    return { order, names, press, focused, pointer, finger }
}

describe('the party set in order in the party check', () => {
    it('moves the keyboard from card to card along the line, around from its end, the first arrow landing on an end', () => {
        const { order, press, focused } = partyOrderOf('wren', 'bryn', 'garran')

        expect(press('ArrowRight')).toBe('kept')
        expect(order.focusedKey.value).toBe('wren')
        press('ArrowRight')
        press('ArrowRight')
        press('ArrowRight')
        press('ArrowDown')
        expect(focused).toEqual(['wren', 'bryn', 'garran', 'wren', 'wren'])
        press('ArrowLeft')
        expect(order.focusedKey.value).toBe('garran')
        expect(press('Escape')).toBe('unused')
        expect(press('Tab')).toBe('unused')
    })

    it('gives the focus back to the card moved, dropped or put back, which its move took it from', () => {
        const { order, press, focused } = partyOrderOf('wren', 'bryn', 'garran')

        order.onCardFocus('wren')
        press('Enter')
        press('ArrowRight')
        press('Escape')
        expect(focused).toEqual(['wren', 'wren'])
        order.onCardClick('bryn')
        order.onCardClick('garran')
        expect(focused.at(-1)).toBe('bryn')
    })

    it('moves up and down to the card above or below as the cards wrap over lines, a card lifted taking its place', () => {
        const { order, names, press } = partyOrderIn(2, ['wren', 'bryn', 'garran', 'corin'])

        order.onCardFocus('bryn')
        press('ArrowDown')
        expect(order.focusedKey.value).toBe('corin')
        press('Enter')
        press('ArrowUp')
        expect(names()).toEqual(['wren', 'corin', 'bryn', 'garran'])
        press('ArrowLeft')
        expect(names()).toEqual(['corin', 'wren', 'bryn', 'garran'])
    })

    it('lifts the card focused with Enter, moves it with the arrows, sets it down with Enter, told to screen readers', () => {
        const { order, names, press } = partyOrderOf('wren', 'bryn', 'garran', 'corin')

        order.onCardFocus('garran')
        press('Enter')
        expect(order.liftedKey.value).toBe('garran')
        expect(order.announcement.value).toMatch(/^Garran lifted, place 3 of 4\. /u)
        press('ArrowUp')
        press('ArrowLeft')
        press('ArrowLeft')
        expect(names()).toEqual(['garran', 'wren', 'bryn', 'corin'])
        expect(order.announcement.value).toBe('Garran, place 1 of 4.')
        expect(order.focusedKey.value).toBe('garran')
        press(' ')
        expect(order.liftedKey.value).toBeNull()
        expect(order.announcement.value).toBe('Garran set down, place 1 of 4.')
        press('ArrowRight')
        expect(order.focusedKey.value).toBe('wren')
    })

    it('puts a card lifted back where it was with Escape, which closes nothing then', () => {
        const { order, names, press } = partyOrderOf('wren', 'bryn', 'garran')

        order.onCardFocus('wren')
        press('Enter')
        press('ArrowRight')
        expect(names()).toEqual(['bryn', 'wren', 'garran'])
        expect(press('Escape')).toBe('kept')
        expect(names()).toEqual(['wren', 'bryn', 'garran'])
        expect(order.liftedKey.value).toBeNull()
        expect(press('Escape')).toBe('unused')
    })

    it('ignores Enter held down from before, lifting nothing', () => {
        const { order, press } = partyOrderOf('wren', 'bryn')

        order.onCardFocus('wren')
        press('Enter', true)
        expect(order.liftedKey.value).toBeNull()
    })

    it('drags a card with any pointer onto another card\'s place, the card following it, told to screen readers', () => {
        const { order, names, pointer } = partyOrderOf('wren', 'bryn', 'garran', 'corin')

        order.pointerDown(pointer(1, 350))
        order.pointerMove(pointer(1, 345))
        expect(order.liftedKey.value).toBeNull()
        order.pointerMove(pointer(1, 250))
        expect(order.liftedKey.value).toBe('corin')
        expect(order.dropKey.value).toBe('garran')
        order.pointerMove(pointer(2, 50))
        order.pointerMove(pointer(1, 150, 60))
        expect(order.dropKey.value).toBe('bryn')
        expect(order.draggedStyle.value).toEqual({ transform: 'translate(-400px, 20px)' })
        order.pointerUp(pointer(1, 150, 60))
        expect(names()).toEqual(['wren', 'corin', 'bryn', 'garran'])
        expect([order.liftedKey.value, order.dropKey.value, order.draggedStyle.value]).toEqual([null, null, {}])
        expect(order.announcement.value).toBe('Corin set down, place 2 of 4.')
        order.onCardClick('bryn')
        expect(order.liftedKey.value).toBeNull()
    })

    it('puts a card dragged back where it was, let go of between cards or taken away by the browser', () => {
        const { order, names, pointer } = partyOrderOf('wren', 'bryn', 'garran')

        order.pointerDown(pointer(1, 50))
        order.pointerMove(pointer(1, 150))
        order.pointerUp(pointer(1, 150, 300))
        expect(names()).toEqual(['wren', 'bryn', 'garran'])
        expect(order.announcement.value).toBe('Wren put back, place 1 of 3.')
        order.pointerDown(pointer(2, 150))
        order.pointerMove(pointer(2, 250))
        order.pointerCancel(2)
        expect([names(), order.liftedKey.value]).toEqual([['wren', 'bryn', 'garran'], null])
    })

    it('lifts a card tapped or clicked, drops it in the place of the next one tapped, puts it back tapped again', () => {
        const { order, names, pointer } = partyOrderOf('wren', 'bryn', 'garran', 'corin')
        const tap = (key: string, pointX: number) => {
            order.pointerDown(pointer(1, pointX))
            order.pointerMove(pointer(1, pointX + 3))
            order.pointerUp(pointer(1, pointX + 3))
            order.onCardClick(key)
        }

        tap('garran', 250)
        expect(order.liftedKey.value).toBe('garran')
        expect(order.announcement.value).toBe(
            'Garran lifted, place 3 of 4. Tap or click the place it goes, or move it with the arrows and set it down with Enter. Escape puts it back.',
        )
        tap('wren', 50)
        expect(names()).toEqual(['garran', 'wren', 'bryn', 'corin'])
        expect(order.liftedKey.value).toBeNull()
        tap('corin', 350)
        tap('corin', 350)
        expect([names(), order.liftedKey.value, order.announcement.value]).toEqual([
            ['garran', 'wren', 'bryn', 'corin'], null, 'Corin put back, place 4 of 4.',
        ])
    })

    it('puts a card lifted by a tap and moved with the arrows back where it was, tapped again', () => {
        const { order, names, press } = partyOrderOf('wren', 'bryn', 'garran')

        order.onCardClick('wren')
        order.onCardFocus('wren')
        press('ArrowRight')
        expect(names()).toEqual(['bryn', 'wren', 'garran'])
        order.onCardClick('wren')
        expect(names()).toEqual(['wren', 'bryn', 'garran'])
    })

    it('leaves a finger moving up or down first to scroll the cards, a card lifted before staying lifted', () => {
        const { order, names, finger } = partyOrderOf('wren', 'bryn', 'garran')

        order.onCardClick('wren')
        order.pointerDown(finger(1, 150))
        order.pointerMove(finger(1, 152, 90))
        order.pointerMove(finger(1, 250, 90))
        order.pointerUp(finger(1, 250, 90))
        order.pointerCancel(1)
        expect([names(), order.liftedKey.value, order.dropKey.value]).toEqual([['wren', 'bryn', 'garran'], 'wren', null])
        order.onCardClick('garran')
        expect(names()).toEqual(['bryn', 'garran', 'wren'])
    })

    it('drags a card with a finger moving sideways first, then anywhere, and with a mouse moving up or down', () => {
        const { order, names, finger, pointer } = partyOrderIn(2, ['wren', 'bryn', 'garran', 'corin'])

        order.pointerDown(finger(1, 50))
        order.pointerMove(finger(1, 70, 55))
        expect(order.liftedKey.value).toBe('wren')
        order.pointerMove(finger(1, 150, 90))
        order.pointerUp(finger(1, 150, 90))
        expect(names()).toEqual(['bryn', 'wren', 'garran', 'corin'])
        order.pointerDown(pointer(2, 50))
        order.pointerMove(pointer(2, 52, 90))
        expect(order.liftedKey.value).toBe('bryn')
    })
})
