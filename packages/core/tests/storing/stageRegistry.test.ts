import { describe, expect, it } from 'vitest'
import { countingEnvironment, type Decision, type StageInstruction } from '../../src/index'
import { StageRegistry } from '../../src/storing/stageRegistry'
import { newProject } from './storingFixture'

const NO_ANIMATION = { kind: null, durationMs: null, wait: false }
const PLACE: Decision = { id: 'place', name: 'Place', multiple: false, values: [{ id: 'roof', name: 'rooftop' }, { id: 'hall', name: 'hall' }] }
const EMPTY: Decision = { id: 'empty', name: 'Empty', multiple: false, values: [] }

function registry() {
    const decisions = [PLACE, EMPTY]

    return new StageRegistry(newProject(), countingEnvironment({ idPrefix: 'new' }), name => decisions.find(decision => decision.name === name))
}

describe('StageRegistry.resolve', () => {
    it('makes a background named, or one per value of a decision in braces', () => {
        const stage = registry()

        expect(stage.resolve({ type: 'background', background: 'Cellar' })).toEqual({ type: 'background', backgroundId: 'new-1' })
        expect(stage.resolve({ type: 'background', background: '{Place}' })).toEqual({ type: 'background', backgroundId: 'new-2', from: 'place' })
        expect(stage.resolve({ type: 'background', background: '{Empty}' })).toEqual({ type: 'background', backgroundId: 'new-4', from: 'empty' })
        expect(stage.created.backgrounds).toEqual(['Cellar', 'rooftop', 'hall', '{Empty}'])
    })

    it('makes an illustration as a background, none for `none`', () => {
        const stage = registry()

        expect(stage.resolve({ type: 'illustration', illustration: null })).toEqual({ type: 'illustration', illustrationId: null })
        expect(stage.resolve({ type: 'illustration', illustration: 'Sunrise' })).toEqual({ type: 'illustration', illustrationId: 'new-1' })
        expect(stage.resolve({ type: 'illustration', illustration: '{Place}' })).toEqual({ type: 'illustration', illustrationId: 'new-2', from: 'place' })
        expect(stage.resolve({ type: 'illustration', illustration: '{Empty}' })).toEqual({ type: 'illustration', illustrationId: null, from: 'empty' })
    })

    it('makes a character entering with its expression, normal when none is named', () => {
        const stage = registry()
        const left = stage.positions.find(position => position.name === 'left')

        expect(stage.resolve({
            type: 'enter',
            character: 'Marie',
            position: { type: 'preset', name: 'left' },
            facing: 'left',
            depth: null,
            expression: null,
            animation: NO_ANIMATION,
        })).toEqual({
            type: 'enter',
            characterId: 'new-1',
            expressionId: 'new-2',
            placement: { type: 'preset', presetId: left?.id },
            facing: 'left',
            depth: null,
            animation: NO_ANIMATION,
        })
        expect(stage.resolve({
            type: 'enter', character: 'marie', position: null, facing: null, depth: 'far', expression: '{Place}', animation: NO_ANIMATION,
        })).toEqual({
            type: 'enter',
            characterId: 'new-1',
            expressionId: 'new-3',
            from: 'place',
            placement: { type: 'auto' },
            facing: null,
            depth: 'far',
            animation: NO_ANIMATION,
        })
    })

    it('moves and changes the picture of a character, with its turnover', () => {
        const stage = registry()

        expect(stage.resolve({ type: 'move', character: 'Jules', position: { type: 'exact', x: 35 }, depth: null, animation: NO_ANIMATION }))
            .toEqual({ type: 'move', characterId: 'new-1', placement: { type: 'exact', x: 35 }, depth: null, animation: NO_ANIMATION })
        expect(stage.resolve({ type: 'move', character: 'Jules', position: null, depth: 'near', animation: NO_ANIMATION }))
            .toEqual({ type: 'move', characterId: 'new-1', placement: null, depth: 'near', animation: NO_ANIMATION })
        expect(stage.resolve({ type: 'expression', character: 'Jules', expression: 'smile', turn: null }))
            .toEqual({ type: 'expression', characterId: 'new-1', expressionId: 'new-2' })
        expect(stage.resolve({ type: 'expression', character: 'Jules', expression: '{Empty}', turn: { durationMs: 400 } }))
            .toEqual({ type: 'expression', characterId: 'new-1', expressionId: 'new-3', from: 'empty', turn: { durationMs: 400 } })
    })

    it.each<StageInstruction>([
        { type: 'continued', text: null },
        { type: 'gameMode', on: true, untilEnding: true },
        { type: 'textMode', mode: 'box' },
        { type: 'clear' },
    ])('keeps %j as it is', instruction => {
        expect(registry().resolve(instruction)).toEqual(instruction)
    })

    it('aims a shake or a flash at a character, keeping the whole stage\'s as it is', () => {
        const stage = registry()

        expect(stage.resolve({ type: 'shake', strength: 'light', durationMs: null, character: null }))
            .toEqual({ type: 'shake', strength: 'light', durationMs: null })
        expect(stage.resolve({ type: 'flash', color: 'red', durationMs: 300, character: 'Bryn' }))
            .toEqual({ type: 'flash', color: 'red', durationMs: 300, characterId: 'new-1' })
    })

    it('names a party\'s pictures, and those of frames and overlays, normal unless told', () => {
        const stage = registry()
        const members = [{ character: 'Bryn', expression: null }, { character: 'Ash', expression: 'hurt' }]

        expect(stage.resolve({ type: 'party', members, atTop: false, hiddenWhileWalking: false }))
            .toEqual({ type: 'party', members: [{ characterId: 'new-1', expressionId: 'new-2' }, { characterId: 'new-3', expressionId: 'new-4' }] })
        expect(stage.resolve({ type: 'overlay', character: 'Bryn', picture: { character: 'Haze', expression: null }, behind: true }))
            .toEqual({ type: 'overlay', characterId: 'new-1', picture: { characterId: 'new-5', expressionId: 'new-6' }, behind: true })
        expect(stage.resolve({ type: 'frame', character: 'Bryn', picture: null }))
            .toEqual({ type: 'frame', characterId: 'new-1', picture: null })
        expect(stage.created.expressions).toContainEqual({ character: 'Ash', expression: 'hurt' })
    })

    it('makes music, sounds, voices and videos by name', () => {
        const stage = registry()

        expect(stage.resolve({ type: 'music', track: null })).toEqual({ type: 'music', musicId: null })
        expect(stage.resolve({ type: 'music', track: 'calm' })).toEqual({ type: 'music', musicId: 'new-1' })
        expect(stage.resolve({ type: 'voice', sound: 'hello' })).toEqual({ type: 'voice', soundId: 'new-2' })
        expect(stage.resolve({ type: 'sound', sound: 'Hello' })).toEqual({ type: 'sound', soundId: 'new-2' })
        expect(stage.resolve({ type: 'video', video: 'intro' })).toEqual({ type: 'video', videoId: 'new-3' })
        expect(stage.resolve({ type: 'exit', character: 'Marie', animation: NO_ANIMATION }))
            .toEqual({ type: 'exit', characterId: 'new-4', animation: NO_ANIMATION })
        expect(stage.resolve({ type: 'wait', seconds: 2 })).toEqual({ type: 'wait', seconds: 2 })
    })
})
