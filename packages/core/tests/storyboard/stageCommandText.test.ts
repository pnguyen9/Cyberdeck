import { describe, expect, it } from 'vitest'
import type { AnimationSpec, StageCommand } from '../../src/format/storyFormat'
import { describeStageCommand } from '../../src/storyboard/stageCommandText'
import { namedProject } from '../namedProject'

const NO_ANIMATION: AnimationSpec = { kind: null, durationMs: null, wait: false }

const CASES: readonly [StageCommand, string][] = [
    [{ type: 'background', backgroundId: 'roof' }, 'bg: Rooftop'],
    [{ type: 'background', backgroundId: 'roof', from: 'mood' }, 'bg: {Mood}'],
    [{ type: 'background', backgroundId: 'gone' }, 'bg: ?'],
    [{ type: 'transition', name: 'fade', durationMs: 500 }, 'transition: fade 0.5s'],
    [{ type: 'shake', strength: 'light', durationMs: null }, 'shake'],
    [{ type: 'shake', strength: 'strong', durationMs: 400 }, 'shake: strong 0.4s'],
    [{ type: 'flash', color: 'white', durationMs: null }, 'flash'],
    [{ type: 'flash', color: 'red', durationMs: null }, 'flash: red'],
    [{ type: 'fade', direction: 'out', color: 'white', durationMs: null }, 'fade out: white'],
    [{ type: 'fade', direction: 'in', color: 'black', durationMs: null }, 'fade in'],
    [{ type: 'tint', tint: null }, 'tint: none'],
    [{ type: 'tint', tint: 'sepia' }, 'tint: sepia'],
    [{ type: 'continued', text: null }, 'to be continued: none'],
    [{ type: 'continued', text: 'Soon' }, 'to be continued: Soon'],
    [{ type: 'gameMode', on: true }, 'game mode'],
    [{ type: 'gameMode', on: true, untilEnding: true }, 'game mode: until an ending'],
    [{ type: 'gameMode', on: false }, 'game mode: off'],
    [{ type: 'noGoingBack', on: true }, 'no going back'],
    [{ type: 'textMode', mode: 'full' }, 'text: full'],
    [{ type: 'clear' }, 'clear'],
    [{ type: 'illustration', illustrationId: 'kiss' }, 'illustration: Kiss'],
    [{ type: 'illustration', illustrationId: null }, 'illustration: none'],
    [{ type: 'illustration', illustrationId: 'kiss', from: 'mood' }, 'illustration: {Mood}'],
    [{ type: 'music', musicId: 'theme' }, 'music: Theme'],
    [{ type: 'music', musicId: null }, 'music: stop'],
    [{ type: 'music', musicId: 'theme', once: true }, 'music: Theme, once'],
    [{ type: 'sound', soundId: 'door' }, 'sound: Door'],
    [{ type: 'voice', soundId: 'door' }, 'voice: Door'],
    [{ type: 'video', videoId: 'intro' }, 'video: Intro'],
    [
        {
            type: 'enter',
            characterId: 'marie',
            expressionId: 'happy',
            placement: { type: 'preset', presetId: 'position-left' },
            facing: 'left',
            depth: 'near',
            animation: { kind: 'fade', durationMs: 400, wait: true },
        },
        'enter: Marie left facing-left near happy fade 0.4s wait',
    ],
    [
        { type: 'enter', characterId: 'marie', expressionId: 'happy', placement: { type: 'auto' }, facing: null, depth: null, animation: NO_ANIMATION },
        'enter: Marie happy',
    ],
    [{ type: 'exit', characterId: 'marie', animation: { kind: 'slide-to-left', durationMs: null, wait: false } }, 'exit: Marie slide-to-left'],
    [{ type: 'exit', characterId: 'nobody', animation: NO_ANIMATION }, 'exit: ?'],
    [{ type: 'move', characterId: 'marie', placement: { type: 'exact', x: 30 }, depth: 'far', animation: NO_ANIMATION }, 'move: Marie 30% far'],
    [{ type: 'move', characterId: 'marie', placement: null, depth: 'near', animation: NO_ANIMATION }, 'move: Marie near'],
    [{ type: 'expression', characterId: 'marie', expressionId: 'happy' }, 'Marie: happy'],
    [{ type: 'expression', characterId: 'marie', expressionId: 'happy', from: 'mood', turn: { durationMs: 800, wait: true } }, 'Marie: {Mood} flip 0.8s wait'],
    [{ type: 'expression', characterId: 'marie', expressionId: 'sad' }, 'Marie: ?'],
    [{ type: 'wait', seconds: 1.5 }, 'wait: 1.5'],
]

describe('describeStageCommand', () => {
    it.each(CASES)('describes %j as its tag is written', (command, expected) => {
        expect(describeStageCommand(command, namedProject())).toBe(expected)
    })

    it('describes every type of command', () => {
        expect(new Set(CASES.map(([command]) => command.type)).size).toBe(21)
    })
})
