import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import { EMPTY_STAGE, type CharacterOnStage, type Framing, type ResolvedAnimation, type StageCatalog, type StageState } from '@cyberdeck/core'
import { WHOLE_PICTURE, type DrawnBox, type SpriteFeet } from '../src/player/spriteFeet'
import { exitAnimation } from '../src/player/stageEffects'
import { hueOf, useStageView } from '../src/player/useStageView'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'

afterEach(stopScopes)

/** Every asset named after its identifier; only those listed in `urls` have a file, `pictures/<id>.png`. */
function catalogOf(options: { urls?: readonly string[]; framing?: Framing } = {}): StageCatalog {
    const urlOf = (assetId: string) => options.urls?.includes(assetId) === true ? `pictures/${assetId}.png` : null

    return {
        backgroundName: backgroundId => `Place ${backgroundId}`,
        backgroundUrl: urlOf,
        characterName: characterId => `Name ${characterId}`,
        characterWrittenName: characterId => `Name ${characterId}`,
        drawnFacing: () => 'left',
        framing: () => options.framing ?? 'fullBody',
        expressionName: (_characterId, expressionId) => `Face ${expressionId}`,
        expressionUrl: (_characterId, expressionId) => urlOf(expressionId),
        expressionUrlByName: () => null,
        musicName: musicId => `Tune ${musicId}`,
        musicUrl: urlOf,
        soundUrl: () => null,
        videoUrl: () => null,
        captionsUrl: () => null,
        illustrationName: illustrationId => `Scene ${illustrationId}`,
        illustrationUrl: urlOf,
        frameUrl: () => null,
        foeSize: () => 1,
        nameColor: () => null,
        fonts: [],
    }
}

function character(overrides: Partial<CharacterOnStage> = {}): CharacterOnStage {
    return {
        characterId: 'ada',
        expressionId: 'calm',
        x: 25,
        facing: 'right',
        depth: 'middle',
        entrance: { kind: 'instant', durationMs: 0, wait: false },
        moveDurationMs: 300,
        ...overrides,
    }
}

/** Feet known for some pictures, the others measured when the test settles them, with the box their drawing fills. */
function feetOf(known: Record<string, number> = {}) {
    const settles = new Map<string, (feet: number, box?: Partial<DrawnBox>) => void>()
    const boxOf = (feet: number | undefined, box: Partial<DrawnBox> = {}) => feet === undefined ? undefined : { ...WHOLE_PICTURE, ...box, bottom: feet }
    const feet: SpriteFeet = {
        known: url => known[url],
        measure: () => Promise.reject(new Error('Measured by its box')),
        knownBox: url => boxOf(known[url]),
        measureBox: url => new Promise(resolve => settles.set(url, (measured, box) => {
            resolve(boxOf(measured, box) ?? WHOLE_PICTURE)
        })),
    }

    return { feet, settles }
}

function stageViewOver(stage: StageState, options: { catalog?: StageCatalog; feet?: SpriteFeet; foesInView?: boolean } = {}) {
    const timers = createFakeTimers()
    const shown = shallowRef(stage)
    const view = inScope(() => useStageView({
        stage: () => shown.value,
        catalog: () => options.catalog ?? catalogOf(),
        scheduler: timers.scheduler,
        feet: options.feet ?? feetOf().feet,
        foesInView: () => options.foesInView ?? false,
    }))

    return { view, shown, timers }
}

describe('the background', () => {
    it('is a dark plain colour when there is none', () => {
        const { view } = stageViewOver(EMPTY_STAGE)

        expect(view.background.value).toEqual({ key: 'none', style: { background: '#0b0d12' }, url: null, placeholderName: null })
    })

    it('is its file when it has one', () => {
        const { view } = stageViewOver({ ...EMPTY_STAGE, backgroundId: 'hall' }, { catalog: catalogOf({ urls: ['hall'] }) })

        expect(view.background.value).toEqual({ key: 'hall', style: {}, url: 'pictures/hall.png', placeholderName: null })
    })

    it('without a file, is its name on colours of its own', () => {
        const { view } = stageViewOver({ ...EMPTY_STAGE, backgroundId: 'hall' })
        const hue = hueOf('Place hall')

        expect(view.background.value.placeholderName).toBe('Place hall')
        expect(view.background.value.style.background)
            .toBe(`linear-gradient(160deg, hsl(${String(hue)} 45% 30%), hsl(${String((hue + 40) % 360)} 50% 12%))`)
    })

    it('gets the same hue for the same name, and a hue under 360', () => {
        expect(hueOf('Place hall')).toBe(hueOf('Place hall'))
        expect(hueOf('Place hall')).not.toBe(hueOf('Place yard'))
        expect(hueOf('a much longer name for a place')).toBeLessThan(360)
    })
})

describe('the transition', () => {
    it('is a cut without one, or for a name the stage does not play', () => {
        expect(stageViewOver(EMPTY_STAGE).view.transition.value)
            .toEqual({ name: 'cut', mode: 'default', style: { '--transition-ms': '0ms', background: '#000' } })
        expect(stageViewOver({ ...EMPTY_STAGE, backgroundTransition: { name: 'swirl', durationMs: 500 } }).view.transition.value.name)
            .toBe('cut')
    })

    it('fades at once, and goes out first through a colour', () => {
        const fade = stageViewOver({ ...EMPTY_STAGE, backgroundTransition: { name: 'fade', durationMs: 500 } }).view.transition.value
        const white = stageViewOver({ ...EMPTY_STAGE, backgroundTransition: { name: 'white', durationMs: 800 } }).view.transition.value

        expect(fade).toEqual({ name: 'fade', mode: 'default', style: { '--transition-ms': '500ms', background: '#000' } })
        expect(white).toEqual({ name: 'white', mode: 'out-in', style: { '--transition-ms': '800ms', background: '#fff' } })
    })
})

describe('the illustration, the tint and the music', () => {
    it('show the illustration\'s file, or its name on a plain picture', () => {
        const withFile = stageViewOver({ ...EMPTY_STAGE, illustrationId: 'map' }, { catalog: catalogOf({ urls: ['map'] }) })
        const withoutFile = stageViewOver({ ...EMPTY_STAGE, illustrationId: 'map' })

        expect(stageViewOver(EMPTY_STAGE).view.illustration.value).toBeNull()
        expect(withFile.view.illustration.value).toEqual({ key: 'map', style: {}, url: 'pictures/map.png', placeholderName: null })
        expect(withoutFile.view.illustration.value?.placeholderName).toBe('Scene map')
    })

    it('colour the background and the characters with the stage\'s tint', () => {
        expect(stageViewOver(EMPTY_STAGE).view.tintStyle.value).toEqual({ filter: 'none' })
        expect(stageViewOver({ ...EMPTY_STAGE, tint: 'grey' }).view.tintStyle.value).toEqual({ filter: 'grayscale(1)' })
    })

    it('give the stage a class for its tint, none without one', () => {
        expect(stageViewOver(EMPTY_STAGE).view.tintClass.value).toBeNull()
        expect(stageViewOver({ ...EMPTY_STAGE, tint: 'sepia' }).view.tintClass.value).toBe('tint-sepia')
    })

    it('names the music only while it has no file', () => {
        expect(stageViewOver(EMPTY_STAGE).view.silentMusicName.value).toBeNull()
        expect(stageViewOver({ ...EMPTY_STAGE, musicId: 'rain' }).view.silentMusicName.value).toBe('Tune rain')
        expect(stageViewOver({ ...EMPTY_STAGE, musicId: 'rain' }, { catalog: catalogOf({ urls: ['rain'] }) }).view.silentMusicName.value)
            .toBeNull()
    })
})

describe('a character', () => {
    it('is named, placed and turned as the stage says', () => {
        const { view } = stageViewOver({ ...EMPTY_STAGE, characters: [character()] })
        const [shown] = view.characters.value

        expect(shown).toMatchObject({
            characterId: 'ada',
            pictureName: 'Name ada, Face calm',
            placeholderLabel: 'Name ada · Face calm',
            initial: 'N',
            imageUrl: null,
            turnClass: null,
            facingArrow: '→',
            isMirrored: true,
            isUpperBody: false,
        })
        expect(shown?.style).toEqual({
            left: '25%',
            transitionDuration: '300ms',
            scale: '1',
            zIndex: 2,
            filter: 'none',
            transformOrigin: '50% 100%',
        })
    })

    it('is larger in front when near, smaller, behind and dimmer when far', () => {
        const near = stageViewOver({ ...EMPTY_STAGE, characters: [character({ depth: 'near' })] }).view.characters.value[0]?.style
        const far = stageViewOver({ ...EMPTY_STAGE, characters: [character({ depth: 'far' })] }).view.characters.value[0]?.style

        expect(near).toMatchObject({ scale: '1.25', zIndex: 3, filter: 'none' })
        expect(far).toMatchObject({ scale: '0.75', zIndex: 1, filter: 'brightness(0.85)' })
    })

    it('in upper body, stands below the stage and zooms around its face when near', () => {
        const catalog = catalogOf({ framing: 'upperBody' })
        const near = stageViewOver({ ...EMPTY_STAGE, characters: [character({ depth: 'near' })] }, { catalog }).view.characters.value[0]
        const far = stageViewOver({ ...EMPTY_STAGE, characters: [character({ depth: 'far' })] }, { catalog }).view.characters.value[0]

        expect(near?.isUpperBody).toBe(true)
        expect(near?.style).toMatchObject({ bottom: '-280px', '--upper-body-height': '1300px', transformOrigin: '50% 15%' })
        expect(far?.style.transformOrigin).toBe('50% 78.46%')
    })
})

describe('the feet of a full-body sprite', () => {
    const SPRITE = 'pictures/calm.png'
    const catalog = catalogOf({ urls: ['calm'] })

    it('are known at once when already worked out', () => {
        const { feet } = feetOf({ [SPRITE]: 0.9 })
        const { view } = stageViewOver({ ...EMPTY_STAGE, characters: [character()] }, { catalog, feet })

        expect(view.characters.value[0]?.style.transformOrigin).toBe('50% 90%')
    })

    it('stand on the bottom edge until measured', async () => {
        const { feet, settles } = feetOf()
        const { view } = stageViewOver({ ...EMPTY_STAGE, characters: [character()] }, { catalog, feet })

        expect(view.characters.value[0]?.style.transformOrigin).toBe('50% 100%')
        settles.get(SPRITE)?.(0.8)
        await nextTick()
        await nextTick()
        expect(view.characters.value[0]?.style.transformOrigin).toBe('50% 80%')
    })

    it('give the box the drawing fills, which a frame laid on the character hugs', async () => {
        const { feet, settles } = feetOf()
        const layers = { ada: { frame: { characterId: 'ada', expressionId: 'calm' } } }
        const { view } = stageViewOver({ ...EMPTY_STAGE, characters: [character()], layers }, { catalog, feet })

        // Not a foe: drawn on its whole box, its feet on the stage's bottom edge.
        expect(view.characters.value[0]?.pictureStyle).toEqual({})
        expect(view.characters.value[0]?.layers.frame?.style.top).toBeUndefined()
        settles.get(SPRITE)?.(0.8, { top: 0.25, left: 0.1, right: 0.9 })
        await nextTick()
        await nextTick()
        expect(view.characters.value[0]?.style.transformOrigin).toBe('50% 80%')
        expect(view.characters.value[0]?.layers.frame?.style).toMatchObject({
            top: 'max(0px, calc(25% - 48px))',
            left: 'max(0px, calc(10% - 48px))',
            right: 'max(0px, calc(10% - 48px))',
            bottom: 'max(0px, calc(20% - 48px))',
        })
        expect(view.characters.value[0]?.targetStyle).toEqual({
            top: 'max(0px, calc(25% - 60px))',
            left: 'max(0px, calc(10% - 60px))',
            right: 'max(0px, calc(10% - 60px))',
            bottom: 'max(0px, calc(20% - 60px))',
        })
    })

    it('of a framed foe are drawn inside its box, the frame and the target rectangle around them', async () => {
        const { feet, settles } = feetOf()
        const layers = { ada: { frame: { characterId: 'ada', expressionId: 'calm' } } }
        const foes = [{ characterId: 'ada', expressionId: 'calm' }]
        const { view } = stageViewOver({ ...EMPTY_STAGE, characters: [character()], layers, foes }, { catalog, feet })

        // Drawn inside its box, the picture leaves room for the frame and the highlight around it, whatever its shape.
        expect(view.characters.value[0]?.pictureStyle).toEqual({ padding: '60px' })
        expect(view.characters.value[0]?.layers.frame?.style.top).toBe('max(0px, calc(0% + 60px - 48px))')
        settles.get(SPRITE)?.(0.8, { top: 0.25, left: 0.1, right: 0.9 })
        await nextTick()
        await nextTick()
        // It grows and shrinks around its feet, which the inset lifts: 80% of its box, less 60 × (1.6 - 1) pixels.
        expect(view.characters.value[0]?.style.transformOrigin).toBe('50% calc(80% - 36px)')
        expect(view.characters.value[0]?.layers.frame?.style).toMatchObject({
            top: 'max(0px, calc(25% + 30px - 48px))',
            left: 'max(0px, calc(10% + 48px - 48px))',
            right: 'max(0px, calc(10% + 48px - 48px))',
            bottom: 'max(0px, calc(20% + 36px - 48px))',
        })
        expect(view.characters.value[0]?.targetStyle).toEqual({
            top: 'max(0px, calc(25% + 30px - 60px))',
            left: 'max(0px, calc(10% + 48px - 60px))',
            right: 'max(0px, calc(10% + 48px - 60px))',
            bottom: 'max(0px, calc(20% + 36px - 60px))',
        })
    })

    it('give the rectangle around a targeted character the box its drawing fills, kept inside its picture', async () => {
        const { feet, settles } = feetOf()
        const { view } = stageViewOver({ ...EMPTY_STAGE, characters: [character()] }, { catalog, feet })

        settles.get(SPRITE)?.(1, { top: 0.4, left: 0.3, right: 0.7 })
        await nextTick()
        await nextTick()
        expect(view.characters.value[0]?.targetStyle).toEqual({
            top: 'max(0px, calc(40% - 12px))',
            left: 'max(0px, calc(30% - 12px))',
            right: 'max(0px, calc(30% - 12px))',
            bottom: 'max(0px, calc(0% - 12px))',
        })
    })

    it('are not measured for an upper-body picture', () => {
        const { feet, settles } = feetOf()

        stageViewOver({ ...EMPTY_STAGE, characters: [character()] }, { catalog: catalogOf({ urls: ['calm'], framing: 'upperBody' }), feet })
        expect(settles.size).toBe(0)
    })
})

describe('the foes standing in a walk\'s view', () => {
    const foes: StageState['foes'] = [
        { characterId: 'moth', expressionId: 'idle', letter: 'A' },
        { characterId: 'moth', expressionId: 'attack', letter: 'B' },
    ]

    it('stand each with the picture its card shows, the overlay laid on its card, not its frame', () => {
        const overlay = { picture: { characterId: 'fire', expressionId: 'flames' }, behind: false }
        const layers = { 'moth/B': { frame: { characterId: 'ring', expressionId: 'gold' }, overlays: [overlay] } }
        const catalog = catalogOf({ urls: ['idle', 'attack', 'flames'] })
        const { view } = stageViewOver({ ...EMPTY_STAGE, foes, layers }, { catalog, foesInView: true })
        const [mothA, mothB] = view.foes.value

        expect(view.foes.value.map(sprite => [sprite.key, sprite.imageUrl, sprite.style.left])).toEqual([
            ['moth/A', 'pictures/idle.png', '33.333333333333336%'],
            ['moth/B', 'pictures/attack.png', '66.66666666666667%'],
        ])
        expect(mothA?.layers).toEqual({ frame: null, overlays: [] })
        expect(mothB?.layers).toEqual({ frame: null, overlays: [{ url: 'pictures/flames.png', behind: false }] })
        expect(mothB?.pictureName).toBe('Name moth, Face attack')
        expect(mothB?.style['--foe-width']).toBe(`${String(1920 / 3 - 32)}px`)
    })

    it('are not drawn in an ordinary scene', () => {
        const { view } = stageViewOver({ ...EMPTY_STAGE, foes })

        expect(view.foes.value).toEqual([])
    })
})

describe('a picture turning over', () => {
    it('narrows the old picture, widens the new one, each in half the time, then ends', async () => {
        const { view, shown, timers } = stageViewOver({ ...EMPTY_STAGE, characters: [character()] })

        shown.value = { ...EMPTY_STAGE, characters: [character({ expressionId: 'smile', turnMs: 400 })] }
        await nextTick()
        expect(view.characters.value[0]).toMatchObject({ pictureName: 'Name ada, Face calm', turnClass: 'turning-out', turnStyle: { '--turn-ms': '200ms' } })

        await timers.pass(200)
        expect(view.characters.value[0]).toMatchObject({ pictureName: 'Name ada, Face smile', turnClass: 'turning-in' })

        await timers.pass(200)
        expect(view.characters.value[0]).toMatchObject({ pictureName: 'Name ada, Face smile', turnClass: null, turnStyle: {} })
        expect(timers.waitingCount()).toBe(0)
    })

    it('does not turn a picture changed without a time, or a character just come on stage', async () => {
        const { view, shown, timers } = stageViewOver({ ...EMPTY_STAGE, characters: [character()] })

        shown.value = {
            ...EMPTY_STAGE,
            characters: [character({ expressionId: 'smile' }), character({ characterId: 'bea', turnMs: 400 })],
        }
        await nextTick()
        expect(view.characters.value.map(onStage => onStage.turnClass)).toEqual([null, null])
        expect(timers.waitingCount()).toBe(0)
    })

    it('starts again from the picture shown when turned over once more', async () => {
        const { view, shown, timers } = stageViewOver({ ...EMPTY_STAGE, characters: [character()] })

        shown.value = { ...EMPTY_STAGE, characters: [character({ expressionId: 'smile', turnMs: 400 })] }
        await nextTick()
        shown.value = { ...EMPTY_STAGE, characters: [character({ expressionId: 'frown', turnMs: 400 })] }
        await nextTick()
        expect(view.characters.value[0]).toMatchObject({ pictureName: 'Name ada, Face smile', turnClass: 'turning-out' })
        expect(timers.waitingCount()).toBe(1)
    })

    it('stops its timers when the stage goes', async () => {
        const { shown, timers } = stageViewOver({ ...EMPTY_STAGE, characters: [character()] })

        shown.value = { ...EMPTY_STAGE, characters: [character({ expressionId: 'smile', turnMs: 400 })] }
        await nextTick()
        stopScopes()
        expect(timers.waitingCount()).toBe(0)
    })
})

describe('a character entering and leaving', () => {
    it('comes in as the text says, and at once without an animation', () => {
        const sliding = character({ entrance: { kind: 'slide-from-left', durationMs: 500, wait: false } })
        const { view } = stageViewOver({ ...EMPTY_STAGE, characters: [sliding, character({ characterId: 'bo' })] })

        expect(view.entranceOf('ada')?.options).toEqual({ duration: 500, easing: 'ease-out', direction: 'normal' })
        expect([view.entranceOf('bo'), view.entranceOf('nobody')]).toEqual([null, null])
    })

    it('goes out as the text says it left', () => {
        const { view } = stageViewOver({ ...EMPTY_STAGE, departures: { ada: { kind: 'fade', durationMs: 300, wait: false } } })

        expect(view.exitOf('ada')?.options).toEqual({ duration: 300, easing: 'ease-in', direction: 'reverse' })
        expect(view.exitOf('bo')).toBeNull()
    })

    it('slides out at the depth it stood, once the stage holds it no more', async () => {
        const slideOut: ResolvedAnimation = { kind: 'slide-to-right', durationMs: 300, wait: false }
        const { view, shown } = stageViewOver({ ...EMPTY_STAGE, characters: [character({ depth: 'near' })] })

        shown.value = { ...EMPTY_STAGE, departures: { ada: slideOut } }
        await nextTick()
        expect(view.exitOf('ada')?.keyframes).toEqual(exitAnimation(slideOut, 'near')?.keyframes)
        expect(view.exitOf('ada')?.keyframes).not.toEqual(exitAnimation(slideOut, 'middle')?.keyframes)
    })
})
