import type { FadeColor, FlashColor, ShakeStrength, TintName } from '../format/storyFormat'
import type { StageHandler } from './stageInstruction'
import { readEffectWords } from './stageWords'
import { isOneOf } from '../shared/isOneOf'
import { readAimedEffectWords } from './stageOnCharacters'

const SHAKE_STRENGTHS: readonly ShakeStrength[] = ['light', 'strong']
const FLASH_COLORS: readonly FlashColor[] = ['white', 'red', 'black']
const FADE_COLORS: readonly FadeColor[] = ['black', 'white']
const TINTS: readonly TintName[] = ['sepia', 'night', 'grey']

const DEFAULT_WAIT_SECONDS = 0.5

/** Any name: players treat those they do not know as a cut, so that newer ones stay readable. */
const readTransition: StageHandler = ({ directive }) => {
    const [name, ...rest] = directive.arguments
    const durationWords = rest.length === 0 ? null : readEffectWords(rest, [])

    return name === undefined || durationWords === null && rest.length > 0
        ? null
        : { type: 'transition', name: name.toLowerCase(), durationMs: durationWords?.durationMs ?? null }
}

/** The whole stage, or one character, `[shake: strong on Bryn]`. */
const readShake: StageHandler = ({ directive }) => {
    const read = readAimedEffectWords(directive.arguments, SHAKE_STRENGTHS)

    return read === null ? null : { type: 'shake', strength: read.name ?? 'light', durationMs: read.durationMs, character: read.character }
}

/** Over the whole stage, or one character, `[flash: red on Bryn]`. */
const readFlash: StageHandler = ({ directive }) => {
    const read = readAimedEffectWords(directive.arguments, FLASH_COLORS)

    return read === null ? null : { type: 'flash', color: read.name ?? 'white', durationMs: read.durationMs, character: read.character }
}

const readFadeOut: StageHandler = ({ directive }) => {
    const read = readEffectWords(directive.arguments, FADE_COLORS)

    return read === null ? null : { type: 'fade', direction: 'out', color: read.name ?? 'black', durationMs: read.durationMs }
}

/** Fading in takes no colour: it clears whatever colour the screen faded out to. */
const readFadeIn: StageHandler = ({ directive }) => {
    const read = readEffectWords(directive.arguments, [])

    return read === null ? null : { type: 'fade', direction: 'in', color: 'black', durationMs: read.durationMs }
}

const readTint: StageHandler = ({ text }) => {
    const tint = text.toLowerCase()

    if (tint === 'none') {
        return { type: 'tint', tint: null }
    }
    return isOneOf(TINTS, tint) ? { type: 'tint', tint } : null
}

const readWait: StageHandler = ({ text }) => {
    if (text === '') {
        return { type: 'wait', seconds: DEFAULT_WAIT_SECONDS }
    }
    const seconds = Number(text)

    return Number.isFinite(seconds) && seconds >= 0 ? { type: 'wait', seconds } : null
}

/** Effects on the screen and pauses, by directive name. */
export const EFFECT_HANDLERS: Readonly<Record<string, StageHandler>> = {
    'transition': readTransition,
    'shake': readShake,
    'flash': readFlash,
    'fade out': readFadeOut,
    'fade in': readFadeIn,
    'tint': readTint,
    'wait': readWait,
}
