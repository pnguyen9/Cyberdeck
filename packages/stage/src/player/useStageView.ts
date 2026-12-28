/**
 * What the stage draws of its state: the background or its placeholder, the characters placed at
 * their depth, the pictures turning over, the transition between backgrounds, the illustration and
 * the music without a file, how each character enters and leaves, and the foes standing in a walk's or a
 * street's view.
 */

import { computed, onScopeDispose, ref, watch, type ComputedRef } from 'vue'
import { effectiveFacing, withoutEntry, type Depth, type StageCatalog, type StageState } from '@cyberdeck/core'
import type { ScheduledTask, Scheduler } from '../ports/timers'
import { WHOLE_PICTURE, type DrawnBox, type SpriteFeet } from './spriteFeet'
import { coverColour, DEPTHS, EMPTY_STAGE_COLOUR, growthHeight, growthOrigin, isDrawnMirrored, isUpperBody, tintFilter, UPPER_BODY } from './stageDrawing'
import { musicUrlOf } from './stageLayers'
import { entranceAnimation, exitAnimation, type StageAnimation } from './stageEffects'
import { characterLayersShown, insetInFrame, insetShift, targetMarkStyle, type CharacterLayersShown } from './characterLayersShown'
import { foeSprites } from './foeSprites'

export interface StageViewDependencies {
    stage: () => StageState
    catalog: () => StageCatalog
    /** Times the pictures turning over. */
    scheduler: Scheduler
    /** Where full-body sprites' feet are, which they grow and shrink around. */
    feet: SpriteFeet
    /** Whether a walk's or a street's framed view shows, which the foes' cards stand in as sprites. False when left out. */
    foesInView?: () => boolean
}

/** A background or an illustration: its file, or its name on a plain picture standing in. */
export interface StagePictureShown {
    key: string
    style: Record<string, string>
    url: string | null
    placeholderName: string | null
}

export interface CharacterShown {
    characterId: string
    /** The sprite's description, `name, expression`, for those who do not see it. */
    pictureName: string
    /** Over the plain picture standing in for a sprite without a file: `name · expression`. */
    placeholderLabel: string
    /** The name's first letter, large on that plain picture. */
    initial: string
    imageUrl: string | null
    /** `turning-out` or `turning-in` while the picture turns over. */
    turnClass: string | null
    turnStyle: Record<string, string>
    facingArrow: string
    isMirrored: boolean
    isUpperBody: boolean
    style: Record<string, string | number>
    /** A foe with a frame laid on it is drawn inside its picture's box, leaving room for the frame and the highlight. */
    pictureStyle: Record<string, string>
    /** The frame and the overlays laid on the character, `[frame]` and `[overlay]`. */
    layers: CharacterLayersShown
    /** Where the rectangle around the character stands while a choice on cards highlights it: around its drawing and its frame. */
    targetStyle: Record<string, string>
}

/** A foe's card standing in a walk's or a street's view, `foeSprites`. */
export interface FoeSpriteShown {
    /** Its card's `cardKey`: the effects and the highlight aimed at the card find its sprite by it. */
    key: string
    /** The sprite's description, `name, expression`, for those who do not see it. */
    pictureName: string
    /** Over the plain picture standing in for a sprite without a file: `name · expression`. */
    placeholderLabel: string
    /** The name's first letter, large on that plain picture. */
    initial: string
    imageUrl: string | null
    /** Its place across the view, and the box its picture fits in. */
    style: Record<string, string>
    /** The overlays laid on its card, `[overlay]`: a frame stays on the card. */
    layers: CharacterLayersShown
    /** Where the rectangle around it stands while a choice on cards highlights its card: around its drawing. */
    targetStyle: Record<string, string>
}

export interface TransitionShown {
    /** `fade`, `black`, `white`, or `cut` for any other name. */
    name: string
    mode: 'out-in' | 'default'
    style: Record<string, string>
}

export interface StageView {
    background: ComputedRef<StagePictureShown>
    characters: ComputedRef<CharacterShown[]>
    /** The foes' cards standing as sprites in a walk's or a street's view, in the row's order: none otherwise. */
    foes: ComputedRef<FoeSpriteShown[]>
    transition: ComputedRef<TransitionShown>
    illustration: ComputedRef<StagePictureShown | null>
    /** The tint's filter over the background and the characters. */
    tintStyle: ComputedRef<{ filter: string }>
    /** The stage's class for its tint, `tint-sepia` for one: null without a tint. */
    tintClass: ComputedRef<string | null>
    /** The music's name while it has no file to be heard. */
    silentMusicName: ComputedRef<string | null>
    /** How the character on the stage comes in, as the text says. Null when it appears at once. */
    entranceOf: (characterId: string) => StageAnimation | null
    /** How the character that left goes out, as the text says. Null when it goes at once. */
    exitOf: (characterId: string) => StageAnimation | null
}

/** How wide a frame's edges are drawn around a character on the stage, as wide as the text box's. */
const STAGE_FRAME_WIDTH = 48

/** Until a file is given, each background name gets its own colours. */
export function hueOf(name: string): number {
    let hash = 0

    for (const character of name) {
        hash = (hash * 31 + character.charCodeAt(0)) % 360
    }
    return hash
}

/** A character's size, place among the others and dimming at its depth. */
function depthStyle(depth: StageState['characters'][number]['depth']) {
    const { scale, order, filter } = DEPTHS[depth]

    return { scale: String(scale), zIndex: order, filter }
}

/**
 * Transitions the stage plays. Any other name is a cut. Through a colour, the old background fades
 * out first.
 */
const KNOWN_TRANSITIONS = new Set(['fade', 'black', 'white'])

interface Turnover {
    expressionId: string
    half: 'out' | 'in'
    halfMs: number
}

/**
 * Pictures turning over, `[card: {Drawn} flip]`, by character: the old picture narrows to nothing,
 * then the new one widens from it, each half of the time given.
 */
function useTurnovers({ stage, scheduler }: Pick<StageViewDependencies, 'stage' | 'scheduler'>) {
    const turnovers = ref<Readonly<Record<string, Turnover>>>({})
    const turnoverTimers = new Map<string, ScheduledTask>()

    function endTurnover(characterId: string) {
        turnovers.value = withoutEntry(turnovers.value, characterId)
        turnoverTimers.delete(characterId)
    }
    watch(() => stage().characters.map(onStage => ({
        characterId: onStage.characterId,
        expressionId: onStage.expressionId,
        turnMs: onStage.turnMs,
    })), (current, previous) => {
        for (const { characterId, expressionId, turnMs } of current) {
            const before = previous.find(candidate => candidate.characterId === characterId)

            if (before === undefined || before.expressionId === expressionId || turnMs === undefined || turnMs <= 0) {
                continue
            }
            turnoverTimers.get(characterId)?.cancel()
            const halfMs = turnMs / 2

            turnovers.value = { ...turnovers.value, [characterId]: { expressionId: before.expressionId, half: 'out', halfMs } }
            turnoverTimers.set(characterId, scheduler.start(() => {
                turnovers.value = { ...turnovers.value, [characterId]: { expressionId, half: 'in', halfMs } }
                turnoverTimers.set(characterId, scheduler.start(() => endTurnover(characterId), halfMs))
            }, halfMs))
        }
    })
    onScopeDispose(() => turnoverTimers.forEach(timer => timer.cancel()))
    return turnovers
}

/**
 * Each character's depth, kept after it leaves the stage, so that its way out is played at the depth
 * it stood: the stage state holds only the characters on the stage.
 */
function useDepthsLeft({ stage }: Pick<StageViewDependencies, 'stage'>) {
    const depths = new Map<string, Depth>()

    watch(() => stage().characters, characters => {
        for (const onStage of characters) {
            depths.set(onStage.characterId, onStage.depth)
        }
    }, { immediate: true })

    /** Unknown, the farthest: its slide is the longest, and clears the stage at any depth. */
    return (characterId: string): Depth => depths.get(characterId) ?? 'far'
}

/**
 * In full body, sizes change around the feet, the lowest drawn row of the picture. That way, a
 * sprite with room under its feet stands on the same line, near or far. The feet are worked out once
 * per picture, with the box its drawing fills, and the whole picture stands in until then. The value
 * changes as each picture's box becomes known, and the characters below read it again.
 */
function useDrawnBoxesKnown({ feet }: Pick<StageViewDependencies, 'feet'>, fullBodyUrls: () => readonly (string | null)[]) {
    const boxesKnown = ref<Readonly<Record<string, DrawnBox>>>({})

    watch(() => fullBodyUrls().flatMap(url => url === null || boxesKnown.value[url] !== undefined ? [] : [url]), urls => {
        for (const url of urls) {
            const known = feet.knownBox(url)

            if (known !== undefined) {
                boxesKnown.value = { ...boxesKnown.value, [url]: known }
                continue
            }
            void feet.measureBox(url).then(measured => {
                boxesKnown.value = { ...boxesKnown.value, [url]: measured }
            })
        }
    }, { immediate: true })
    return (imageUrl: string | null) => imageUrl === null ? WHOLE_PICTURE : (boxesKnown.value[imageUrl] ?? WHOLE_PICTURE)
}

function backgroundOf(stage: StageState, catalog: StageCatalog): StagePictureShown {
    const backgroundId = stage.backgroundId

    if (backgroundId === null) {
        return { key: 'none', style: { background: EMPTY_STAGE_COLOUR }, url: null, placeholderName: null }
    }
    const url = catalog.backgroundUrl(backgroundId)

    if (url !== null) {
        return { key: backgroundId, style: {}, url, placeholderName: null }
    }
    const name = catalog.backgroundName(backgroundId)
    const hue = hueOf(name)

    return {
        key: backgroundId,
        style: { background: `linear-gradient(160deg, hsl(${String(hue)} 45% 30%), hsl(${String((hue + 40) % 360)} 50% 12%))` },
        url: null,
        placeholderName: name,
    }
}

/** Over the whole stage. Without a file, its name stands in, on a plain picture. */
function illustrationOf(stage: StageState, catalog: StageCatalog): StagePictureShown | null {
    const illustrationId = stage.illustrationId

    if (illustrationId === null) {
        return null
    }
    const url = catalog.illustrationUrl(illustrationId)

    return url !== null
        ? { key: illustrationId, style: {}, url, placeholderName: null }
        : {
            key: illustrationId,
            style: { background: 'linear-gradient(160deg, #2a2440, #0d0b14)' },
            url: null,
            placeholderName: catalog.illustrationName(illustrationId),
        }
}

function transitionOf(stage: StageState): TransitionShown {
    const announced = stage.backgroundTransition
    const name = announced !== null && KNOWN_TRANSITIONS.has(announced.name) ? announced.name : 'cut'

    return {
        name,
        mode: name === 'black' || name === 'white' ? 'out-in' : 'default',
        style: { '--transition-ms': `${String(announced?.durationMs ?? 0)}ms`, background: coverColour(name) },
    }
}

/**
 * Where a character stands and how large: its depth, and the point it grows and shrinks around, its picture drawn
 * `inset` pixels inside its box.
 */
function placementOf(onStage: StageState['characters'][number], isInUpperBody: boolean, feet: number, inset: number) {
    const height = growthHeight(isInUpperBody, onStage.depth, feet)

    return {
        left: `${String(onStage.x)}%`,
        transitionDuration: `${String(onStage.moveDurationMs)}ms`,
        ...depthStyle(onStage.depth),
        transformOrigin: growthOrigin(height, insetShift(height, inset)),
        ...(isInUpperBody ? { bottom: `-${String(UPPER_BODY.below)}px`, '--upper-body-height': `${String(UPPER_BODY.height)}px` } : {}),
    }
}

/** The foes' cards standing as sprites in a walk's or a street's view, as `foeSprites` places them, each with its picture's file. */
function useFoeSprites({ stage, catalog, foesInView }: Pick<StageViewDependencies, 'stage' | 'catalog' | 'foesInView'>) {
    return computed(() => foeSprites(stage(), foesInView?.() ?? false, catalog().foeSize).map(sprite => ({
        ...sprite,
        imageUrl: catalog().expressionUrl(sprite.card.characterId, sprite.expressionId),
    })))
}

/** A foe's sprite as drawn: its picture, its place and box, the overlays laid on its card and the highlight around it. */
function foeSpriteShown(
    sprite: ReturnType<typeof useFoeSprites>['value'][number],
    stage: StageState,
    catalog: StageCatalog,
    drawn: DrawnBox,
): FoeSpriteShown {
    const name = catalog.characterName(sprite.card.characterId)
    const expression = catalog.expressionName(sprite.card.characterId, sprite.expressionId)
    const overlays = stage.layers[sprite.key]?.overlays

    return {
        key: sprite.key,
        pictureName: `${name}, ${expression}`,
        placeholderLabel: `${name} · ${expression}`,
        initial: name.charAt(0).toUpperCase(),
        imageUrl: sprite.imageUrl,
        style: {
            left: `${String(sprite.x)}%`,
            '--foe-width': `${String(sprite.maximum.width)}px`,
            '--foe-height': `${String(sprite.maximum.height)}px`,
            '--foe-size': String(sprite.size),
        },
        layers: characterLayersShown(overlays === undefined ? undefined : { overlays }, catalog, STAGE_FRAME_WIDTH, drawn),
        targetStyle: targetMarkStyle(drawn, 0, 0),
    }
}

export function useStageView(dependencies: StageViewDependencies): StageView {
    const { stage, catalog } = dependencies
    const turnovers = useTurnovers(dependencies)
    const sprites = useFoeSprites(dependencies)
    const drawnBoxOf = useDrawnBoxesKnown(dependencies, () => [
        ...stage().characters.map(onStage => isUpperBody(catalog(), onStage.characterId)
            ? null
            : catalog().expressionUrl(onStage.characterId, onStage.expressionId)),
        ...sprites.value.map(sprite => sprite.imageUrl),
    ])
    const depthOf = useDepthsLeft(dependencies)

    const characters = computed(() => stage().characters.map(onStage => {
        const facing = effectiveFacing(onStage)
        const turnover = turnovers.value[onStage.characterId]
        const expressionId = turnover?.expressionId ?? onStage.expressionId
        const isInUpperBody = isUpperBody(catalog(), onStage.characterId)
        const imageUrl = catalog().expressionUrl(onStage.characterId, expressionId)
        const name = catalog().characterName(onStage.characterId)
        const expression = catalog().expressionName(onStage.characterId, expressionId)
        const drawn = isInUpperBody ? WHOLE_PICTURE : drawnBoxOf(imageUrl)
        const layers = stage().layers[onStage.characterId]
        const frameWidth = layers?.frame === undefined ? 0 : STAGE_FRAME_WIDTH
        const isFoe = stage().foes.some(foe => foe.characterId === onStage.characterId)
        const inset = frameWidth === 0 || !isFoe ? 0 : insetInFrame(frameWidth)

        return {
            characterId: onStage.characterId,
            pictureName: `${name}, ${expression}`,
            placeholderLabel: `${name} · ${expression}`,
            initial: name.charAt(0).toUpperCase(),
            imageUrl,
            turnClass: turnover === undefined ? null : `turning-${turnover.half}`,
            turnStyle: turnover === undefined ? {} : { '--turn-ms': `${String(turnover.halfMs)}ms` },
            facingArrow: facing === 'left' ? '←' : facing === 'right' ? '→' : '',
            isMirrored: isDrawnMirrored(onStage, catalog()),
            isUpperBody: isInUpperBody,
            style: placementOf(onStage, isInUpperBody, drawn.bottom, inset),
            pictureStyle: inset === 0 ? {} : { padding: `${String(inset)}px` },
            layers: characterLayersShown(layers, catalog(), STAGE_FRAME_WIDTH, drawn, inset),
            targetStyle: targetMarkStyle(drawn, frameWidth, inset),
        }
    }))

    return {
        background: computed(() => backgroundOf(stage(), catalog())),
        characters,
        foes: computed(() => sprites.value.map(sprite => foeSpriteShown(sprite, stage(), catalog(), drawnBoxOf(sprite.imageUrl)))),
        transition: computed(() => transitionOf(stage())),
        illustration: computed(() => illustrationOf(stage(), catalog())),
        tintStyle: computed(() => ({ filter: tintFilter(stage().tint) })),
        tintClass: computed(() => {
            const tint = stage().tint

            return tint === null ? null : `tint-${tint}`
        }),
        silentMusicName: computed(() => {
            const musicId = stage().musicId

            return musicId === null || musicUrlOf(stage(), catalog()) !== null ? null : catalog().musicName(musicId)
        }),
        entranceOf: characterId => {
            const onStage = stage().characters.find(character => character.characterId === characterId)

            return entranceAnimation(onStage?.entrance, onStage?.depth ?? depthOf(characterId))
        },
        exitOf: characterId => exitAnimation(stage().departures[characterId], depthOf(characterId)),
    }
}
