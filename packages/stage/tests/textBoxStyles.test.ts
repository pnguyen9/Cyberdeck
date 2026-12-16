import { describe, expect, it } from 'vitest'
import { boxStyle, plateStyle, type PlatePlacement } from '../src/player/textBoxStyles'

const BOX = { stageWidth: 1920, boxWidth: 1664 } as const satisfies PlatePlacement

describe('the text box\'s styles', () => {
    it('draws the box in the game\'s frame, stretched by its edges, and plainly without one', () => {
        expect(boxStyle(null)).toEqual({})
        expect(boxStyle('frames/box.png')).toEqual({
            borderImage: 'url("frames/box.png") 30% fill / 48px stretch',
            background: 'none',
            borderColor: 'transparent',
            boxShadow: 'none',
        })
    })

    it('slides the plate over its speaker, kept over the box, and leaves it at the left without one', () => {
        expect(plateStyle({ ...BOX, speakerX: 50 })).toEqual({ left: '832px', transform: 'translateX(-50%)' })
        expect(plateStyle({ ...BOX, speakerX: 0 })).toEqual({ left: '160px', transform: 'translateX(-50%)' })
        expect(plateStyle({ ...BOX, speakerX: 100 })).toEqual({ left: '1504px', transform: 'translateX(-50%)' })
        expect(plateStyle({ ...BOX, speakerX: null })).toEqual({})
    })

    it('jumps without sliding, or stays at the place the player fixed', () => {
        expect(plateStyle({ ...BOX, speakerX: 50, plateMotion: 'jump' })).toEqual({ left: '832px', transform: 'translateX(-50%)', transition: 'none' })
        expect(plateStyle({ ...BOX, speakerX: 50, plateMotion: 'fixed' })).toEqual({ transition: 'none' })
        expect(plateStyle({ ...BOX, plateMotion: 'fixed', platePlace: 'middle' })).toEqual({ left: '832px', transform: 'translateX(-50%)', transition: 'none' })
        expect(plateStyle({ ...BOX, plateMotion: 'fixed', platePlace: 'right' })).toEqual({ left: 'auto', right: '56px', transition: 'none' })
    })

    it('gives the plate the game\'s frame and the speaker\'s colour', () => {
        expect(plateStyle({ ...BOX, plateFrame: 'frames/plate.png', plateColor: '#ff0000' })).toMatchObject({
            borderImage: 'url("frames/plate.png") 30% fill / 20px stretch',
            color: '#ff0000',
        })
    })
})
