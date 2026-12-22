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

/**
 * The party's cards as the stage would show them, following each order set, and the card focused last. They stand in
 * one line, or with `columns`, in lines of that many cards.
 */
function partyOrderOf(...characterIds: string[]) {
    return partyOrderIn(characterIds.length, characterIds)
}

function partyOrderIn(columns: number, characterIds: readonly string[]) {
    const cards = shallowRef(characterIds.map(card))
    const focused: string[] = []
    const order = usePartyOrder({
        cards: () => cards.value,
        reorder: ordered => {
            cards.value = ordered.map(characterId => card(characterId))
        },
        focusCard: key => focused.push(key),
        cardBoxes: () => cards.value.map((_shown, place) => ({
            left: (place % columns) * 120,
            top: Math.floor(place / columns) * 200,
            width: 100,
            height: 180,
        })),
        messages: () => messagesIn('en').player,
    })
    const names = () => cards.value.map(shown => shown.key)
    const press = (key: string, isRepeat = false) => order.pressKey({ key, isRepeat })

    return { order, names, press, focused }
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

    it('lifts the card focused with Enter, moves it with the arrows, sets it down with Enter, told to screen readers', () => {
        const { order, names, press } = partyOrderOf('wren', 'bryn', 'garran', 'corin')

        order.onCardFocus('garran')
        press('Enter')
        expect(order.liftedKey.value).toBe('garran')
        expect(order.announcement.value).toBe('Garran lifted, place 3 of 4. The arrows move it, Enter sets it down, Escape puts it back.')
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

    it('drops a card dragged in the place of the card it lands on, the others making room', () => {
        const { order, names } = partyOrderOf('wren', 'bryn', 'garran', 'corin')
        const carried: string[] = []

        order.dragStart('corin', { setData: (_format, data) => carried.push(data) })
        expect(carried).toEqual(['Corin'])
        order.dragOver('corin')
        expect(order.dropKey.value).toBeNull()
        order.dragOver('bryn')
        expect(order.dropKey.value).toBe('bryn')
        order.drop('bryn')
        expect(names()).toEqual(['wren', 'corin', 'bryn', 'garran'])
        expect(order.liftedKey.value).toBeNull()
        expect(order.dropKey.value).toBeNull()

        order.dragStart('wren', null)
        order.drop('garran')
        expect(names()).toEqual(['corin', 'bryn', 'garran', 'wren'])
    })

    it('sets no order for a drag that ends where it began', () => {
        const { order, names } = partyOrderOf('wren', 'bryn')
        let orders = 0
        const watched = usePartyOrder({
            cards: () => [card('wren'), card('bryn')],
            reorder: () => { orders++ },
            focusCard: () => undefined,
            cardBoxes: () => [],
            messages: () => messagesIn('en').player,
        })

        watched.dragStart('wren', null)
        watched.drop('wren')
        watched.dragStart('bryn', null)
        watched.dragEnd()
        expect(orders).toBe(0)
        expect(watched.liftedKey.value).toBeNull()
        expect(names()).toEqual(['wren', 'bryn'])
        expect(order.announcement.value).toBe('')
    })
})
