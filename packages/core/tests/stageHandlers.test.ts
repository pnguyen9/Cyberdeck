import { describe, expect, it } from 'vitest'
import { DEFAULT_TURN_MS, pictureTurnWords } from '../src/format/pictureTurnWords'
import { readPictureTurn } from '../src/importer/pictureTurn'
import { readExpressionChange } from '../src/importer/stageCharacters'
import { interpretStageDirective, STAGE_HANDLERS, STAGE_KEYWORDS } from '../src/importer/stageDirectives'
import { EFFECT_HANDLERS } from '../src/importer/stageEffects'
import type { StageHandler, StageVocabulary } from '../src/importer/stageInstruction'
import { MODE_HANDLERS } from '../src/importer/stageModes'
import { SCENERY_HANDLERS } from '../src/importer/stageScenery'
import { leadingCharacterWordCount, readArgumentWords, readEffectWords, wordsBeforeFirstKeyword } from '../src/importer/stageWords'

const VOCABULARY: StageVocabulary = { characterNames: ['Old Marie'], positionNames: ['left', 'center', 'right'] }

/** Reads a directive with one handler, its words split on spaces. */
function read(handler: StageHandler | undefined, name: string, text: string, written?: string) {
    const directiveArguments = text === '' ? [] : text.split(' ')

    return handler?.({ directive: { name, arguments: directiveArguments, ...(written === undefined ? {} : { written }) }, text }, VOCABULARY)
}

describe('STAGE_HANDLERS', () => {
    it('reads every stage keyword but `style`, which the import reads with the text', () => {
        expect(Object.keys(STAGE_HANDLERS).sort()).toEqual(STAGE_KEYWORDS.filter(keyword => keyword !== 'style').sort())
    })

    it('reads a name that is no keyword, even one an object has, as a character changing picture', () => {
        for (const name of ['constructor', 'toString', '__proto__', 'style']) {
            expect(interpretStageDirective({ name, arguments: ['smile'] }, VOCABULARY)).toEqual({
                type: 'expression', character: name, expression: 'smile', turn: null,
            })
        }
    })
})

describe('SCENERY_HANDLERS', () => {
    it.each([
        ['bg', 'old school', { type: 'background', background: 'old school' }],
        ['background', '', null],
        ['music', 'Stop', { type: 'music', track: null }],
        ['music', 'Victory, Once', { type: 'music', track: 'Victory', once: true }],
        ['music', 'Victory once', { type: 'music', track: 'Victory once' }],
        ['music', 'Stop, once', { type: 'music', track: null }],
        ['music', 'Once upon a time', { type: 'music', track: 'Once upon a time' }],
        ['music', '', null],
        ['sound', 'door', { type: 'sound', sound: 'door' }],
        ['voice', 'hello', { type: 'voice', sound: 'hello' }],
        ['video', 'intro', { type: 'video', video: 'intro' }],
        ['video', '', null],
        ['illustration', 'None', { type: 'illustration', illustration: null }],
        ['cg', 'Sunrise', { type: 'illustration', illustration: 'Sunrise' }],
        ['cg', '', null],
    ])('[%s: %s]', (name, text, expected) => {
        expect(read(SCENERY_HANDLERS[name], name, text)).toEqual(expected)
    })
})

describe('EFFECT_HANDLERS', () => {
    it.each([
        ['transition', 'Black 1.5s', { type: 'transition', name: 'black', durationMs: 1500 }],
        ['transition', 'fade slow', null],
        ['transition', '', null],
        ['shake', '', { type: 'shake', strength: 'light', durationMs: null, character: null }],
        ['shake', 'strong 500ms', { type: 'shake', strength: 'strong', durationMs: 500, character: null }],
        ['shake', 'Bryn', { type: 'shake', strength: 'light', durationMs: null, character: 'Bryn' }],
        ['shake', 'strong 1s Old Marie', { type: 'shake', strength: 'strong', durationMs: 1000, character: 'Old Marie' }],
        ['shake', 'red on Bryn', null],
        ['shake', 'strong on', null],
        ['flash', 'red 0.2s', { type: 'flash', color: 'red', durationMs: 200, character: null }],
        ['flash', 'red on Bryn', { type: 'flash', color: 'red', durationMs: null, character: 'Bryn' }],
        ['fade out', 'white 2', { type: 'fade', direction: 'out', color: 'white', durationMs: 2000 }],
        ['fade in', '', { type: 'fade', direction: 'in', color: 'black', durationMs: null }],
        ['fade in', 'white', null],
        ['tint', 'none', { type: 'tint', tint: null }],
        ['tint', 'Sepia', { type: 'tint', tint: 'sepia' }],
        ['tint', 'blue', null],
        ['wait', '', { type: 'wait', seconds: 0.5 }],
        ['wait', '1.5', { type: 'wait', seconds: 1.5 }],
        ['wait', '-1', null],
    ])('[%s: %s]', (name, text, expected) => {
        expect(read(EFFECT_HANDLERS[name], name, text)).toEqual(expected)
    })
})

describe('MODE_HANDLERS', () => {
    it.each([
        ['text', 'Full', { type: 'textMode', mode: 'full' }],
        ['text', 'wide', null],
        ['clear', '', { type: 'clear' }],
        ['clear', 'all', null],
        ['game mode', '', { type: 'gameMode', on: true }],
        ['game mode', 'ON', { type: 'gameMode', on: true }],
        ['no going back', 'off', { type: 'noGoingBack', on: false }],
        ['no going back', 'until  an ending', { type: 'noGoingBack', on: true, untilEnding: true }],
        ['game mode', 'later', null],
        ['to be continued', 'none', { type: 'continued', text: null }],
        ['to be continued', '', null],
    ])('[%s: %s]', (name, text, expected) => {
        expect(read(MODE_HANDLERS[name], name, text)).toEqual(expected)
    })

    it('writes the words to be continued as written, commas included', () => {
        expect(read(MODE_HANDLERS['to be continued'], 'to be continued', 'Soon at last', ' Soon, at last ')).toEqual({
            type: 'continued', text: 'Soon, at last',
        })
    })
})

describe('readExpressionChange', () => {
    it('reads a picture, or one turning over', () => {
        expect(read(readExpressionChange, 'card', 'flip')).toEqual({ type: 'expression', character: 'card', expression: 'flip', turn: null })
        expect(read(readExpressionChange, 'card', '{Drawn} flip 0.2s wait')).toEqual({
            type: 'expression', character: 'card', expression: '{Drawn}', turn: { durationMs: 200, wait: true },
        })
        expect(read(readExpressionChange, 'card', '')).toBeNull()
    })
})

describe('pictureTurn', () => {
    it('reads a turnover, its time by default the usual one', () => {
        expect(readPictureTurn('ace flip')).toEqual({ expression: 'ace', turn: { durationMs: DEFAULT_TURN_MS } })
        expect(readPictureTurn('ace FLIP 300ms')).toEqual({ expression: 'ace', turn: { durationMs: 300 } })
        expect(readPictureTurn('flip')).toBeNull()
        expect(readPictureTurn('ace flip slowly')).toBeNull()
    })

    it('writes a turnover back as read', () => {
        expect(pictureTurnWords(undefined)).toBe('')
        expect(pictureTurnWords({ durationMs: DEFAULT_TURN_MS })).toBe('flip')
        expect(pictureTurnWords({ durationMs: 200, wait: true })).toBe('flip 0.2s wait')
    })
})

describe('stageWords', () => {
    it('reads an effect’s name and duration, once each', () => {
        expect(readEffectWords(['Red', '2'], ['red'])).toEqual({ name: 'red', durationMs: 2000 })
        expect(readEffectWords(['red', 'red'], ['red'])).toBeNull()
        expect(readEffectWords(['1s', '2s'], [])).toBeNull()
    })

    it('sorts the words after a character, refusing those out of place', () => {
        expect(readArgumentWords(['left', 'middle', 'facing-left', 'smile', 'fade', '1s', 'wait'], 'enter', VOCABULARY)).toEqual({
            position: { type: 'preset', name: 'left' },
            facing: 'left',
            depth: 'middle',
            expression: 'smile',
            animation: { kind: 'fade', durationMs: 1000, wait: true },
        })
        expect(readArgumentWords(['middle'], 'move', VOCABULARY)?.position).toEqual({ type: 'preset', name: 'center' })
        expect(readArgumentWords(['left'], 'exit', VOCABULARY)).toBeNull()
        expect(readArgumentWords(['smile'], 'move', VOCABULARY)).toBeNull()
        expect(readArgumentWords(['slide-from-left'], 'exit', VOCABULARY)).toBeNull()
        expect(readArgumentWords(['120%'], 'enter', VOCABULARY)).toBeNull()
    })

    it('finds the words naming the character', () => {
        expect(leadingCharacterWordCount(['old', 'marie', 'left'], VOCABULARY)).toBe(2)
        expect(leadingCharacterWordCount(['jules', 'smile'], VOCABULARY)).toBe(1)
        expect(leadingCharacterWordCount(['left'], VOCABULARY)).toBe(0)
        expect(wordsBeforeFirstKeyword(['big', 'jules', 'fade'], VOCABULARY)).toBe(2)
        expect(wordsBeforeFirstKeyword(['jules'], VOCABULARY)).toBe(1)
    })
})
