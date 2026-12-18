import { describe, expect, it } from 'vitest'
import { countingEnvironment, createProject, type ProjectDocument, type StageCommand, type StoredNode } from '../../src/index'
import { conditionText } from '../../src/export/conditionText'
import { definitionLine, globalDefinitionLines } from '../../src/export/definitionLines'
import { directiveText } from '../../src/export/directiveText'
import { writeNode } from '../../src/export/nodeLines'
import { pageText } from '../../src/export/pageText'
import { required } from '../../src/shared/required'

const NO_ANIMATION = { kind: null, durationMs: null, wait: false }

function projectWithEntries(): ProjectDocument {
    const project = createProject({ name: 'Game', locale: 'en' }, countingEnvironment())

    return {
        ...project,
        decisions: [{ id: 'mood', name: 'Mood', multiple: false, values: [{ id: 'calm', name: 'Calm' }, { id: 'angry', name: 'Angry' }] }],
        counters: [{ id: 'gold', name: 'Gold', initial: 150, decimals: 2 }],
        askedNames: [{ id: 'hero', name: 'Hero', defaultName: 'Sam' }],
        endings: [{ id: 'gone', name: 'Gone', translations: { fr: 'Partie' } }],
        memories: [{ id: 'secret', name: 'Secret' }],
        styles: [{ id: 'whisper', name: 'Whisper', properties: ['italic', 'small'] }],
        characters: [
            { id: 'marie', name: 'Marie', drawnFacing: null, expressions: [{ id: 'smile', name: 'smile', assetId: null }] },
            { id: 'card', name: 'card', drawnFacing: null, expressions: [{ id: 'normal', name: 'normal', assetId: null }] },
        ],
        backgrounds: [{ id: 'roof', name: 'rooftop', assetId: null }],
        music: [{ id: 'calm-track', name: 'calm', assetId: null }],
        sounds: [{ id: 'door', name: 'door', assetId: null }],
        illustrations: [{ id: 'sun', name: 'Sunrise', assetId: null }],
        videos: [{ id: 'intro', name: 'intro', assetId: null }],
    }
}

const PROJECT = projectWithEntries()
const LEFT = required(PROJECT.positions.find(position => position.name === 'left'))

describe('directiveText', () => {
    it.each<[StageCommand, string]>([
        [{ type: 'background', backgroundId: 'roof' }, '[bg: rooftop]'],
        [{ type: 'background', backgroundId: 'unknown' }, '[bg: ?]'],
        [{ type: 'background', backgroundId: 'roof', from: 'mood' }, '[bg: {Mood}]'],
        [{ type: 'transition', name: 'black', durationMs: 1500 }, '[transition: black 1.5s]'],
        [{ type: 'shake', strength: 'strong', durationMs: null }, '[shake: strong]'],
        [{ type: 'continued', text: null }, '[to be continued: none]'],
        [{ type: 'gameMode', on: true, untilEnding: true }, '[game mode: until an ending]'],
        [{ type: 'noGoingBack', on: false }, '[no going back: off]'],
        [{ type: 'textMode', mode: 'full' }, '[text: full]'],
        [{ type: 'clear' }, '[clear]'],
        [{ type: 'illustration', illustrationId: null }, '[illustration: none]'],
        [{ type: 'illustration', illustrationId: 'sun' }, '[illustration: Sunrise]'],
        [{ type: 'music', musicId: null }, '[music: stop]'],
        [{ type: 'music', musicId: 'calm-track' }, '[music: calm]'],
        [{ type: 'voice', soundId: 'door' }, '[voice: door]'],
        [{ type: 'video', videoId: 'intro' }, '[video: intro]'],
        [
            {
                type: 'enter',
                characterId: 'marie',
                expressionId: 'smile',
                placement: { type: 'preset', presetId: LEFT.id },
                facing: 'left',
                depth: 'middle',
                animation: { kind: 'fade', durationMs: 800, wait: true },
            },
            '[enter: Marie left facing-left middle smile fade 0.8s wait]',
        ],
        [
            { type: 'enter', characterId: 'card', expressionId: 'normal', placement: { type: 'auto' }, facing: null, depth: 'middle', animation: NO_ANIMATION },
            '[enter: card]',
        ],
        [{ type: 'exit', characterId: 'marie', animation: { kind: 'fade', durationMs: null, wait: false } }, '[exit: Marie fade]'],
        [{ type: 'move', characterId: 'marie', placement: { type: 'exact', x: 35 }, depth: 'far', animation: NO_ANIMATION }, '[move: Marie 35% far]'],
        [{ type: 'move', characterId: 'marie', placement: null, depth: 'near', animation: NO_ANIMATION }, '[move: Marie near]'],
        [{ type: 'expression', characterId: 'card', expressionId: 'normal', turn: { durationMs: 200 } }, '[card: normal flip 0.2s]'],
        [{ type: 'expression', characterId: 'ghost', expressionId: 'none' }, '[?: ?]'],
        [{ type: 'wait', seconds: 0.6 }, '[wait: 0.6]'],
    ])('writes %j as %s', (command, expected) => {
        expect(directiveText(command, PROJECT)).toBe(expected)
    })
})

describe('conditionText', () => {
    it('writes alternatives of requirements, `and` spread over `or`', () => {
        const isCalm = { type: 'is', decisionId: 'mood', valueId: 'calm', negated: false } as const
        const isAngry = { type: 'is', decisionId: 'mood', valueId: 'angry', negated: false } as const
        const remembered = { type: 'remembered', memoryId: 'secret', negated: false } as const

        expect(conditionText({ type: 'and', conditions: [{ type: 'or', conditions: [isCalm, isAngry] }, remembered] }, PROJECT))
            .toBe('Mood is Calm and remembered Secret or Mood is Angry and remembered Secret')
    })
})

describe('pageText', () => {
    it('writes who speaks, styles and inline directives where they are', () => {
        expect(pageText({
            type: 'page',
            id: 'page',
            kind: 'dialogue',
            speakerId: 'marie',
            text: 'Hello there.',
            commandsBefore: [],
            inlineCommands: [{ type: 'wait', seconds: 1, offset: 6 }],
            styles: [{ start: 0, end: 5, styleId: 'whisper' }, { start: 6, end: 12, styleId: 'whisper' }],
        }, PROJECT)).toBe('— Marie: [style: Whisper]Hello[style: none] [style: Whisper][wait: 1]there.')
    })
})

describe('definitionLines', () => {
    it('declares a decision, a counter or a style, and nothing for one the project lacks', () => {
        expect(definitionLine(PROJECT, 'decision', 'mood')).toBe('[decision: Mood = Calm | Angry]')
        expect(definitionLine(PROJECT, 'counter', 'gold')).toBe('[counter: Gold = 1.50]')
        expect(definitionLine(PROJECT, 'style', 'whisper')).toBe('[style: Whisper = italic, small]')
        expect(definitionLine(PROJECT, 'decision', 'unknown')).toBeNull()
    })

    it('declares the project’s own definitions, leaving out those a chapter holds', () => {
        const chapter = { nodes: [{ type: 'definition', id: 'definition', kind: 'counter', definedId: 'gold' }] }

        expect(globalDefinitionLines(PROJECT, [chapter] as never)).toEqual(['[decision: Mood = Calm | Angry]', '[style: Whisper = italic, small]'])
    })
})

/** The lines written for a node, nodes inside it written as their type. */
function linesOf(node: StoredNode, language = 'en'): string[] {
    const lines: string[] = []

    writeNode(node, {
        project: PROJECT,
        scenes: [{ id: 'scene', title: 'Rooftop talk' } as never],
        language,
        line: text => { lines.push(text) },
        nodes: nodes => { lines.push(...nodes.map(inner => `<${inner.type}>`)) },
    })
    return lines
}

describe('writeNode', () => {
    const isCalm = { type: 'is', decisionId: 'mood', valueId: 'calm', negated: false } as const

    it.each<[string, StoredNode, string[]]>([
        [
            'a narration page that would read as a heading',
            { type: 'page', id: 'page', kind: 'narration', speakerId: null, text: '# not a title', commandsBefore: [], inlineCommands: [] },
            ['[wait: 0]# not a title'],
        ],
        [
            'a page after its directives',
            { type: 'page', id: 'page', kind: 'narration', speakerId: null, text: 'Hi.', commandsBefore: [{ type: 'clear' }], inlineCommands: [] },
            ['[clear]', 'Hi.'],
        ],
        ['a stage node', { id: 'stage', type: 'stage', commands: [{ type: 'clear' }, { type: 'wait', seconds: 1 }] }, ['[clear]', '[wait: 1]']],
        [
            'a choice',
            {
                id: 'choice',
                type: 'choice',
                decisionId: 'mood',
                timeLimitMs: 5000,
                below: true,
                options: [
                    { id: 'one', text: 'Stay', valueId: 'calm', condition: isCalm, timeout: true },
                    { id: 'two', text: 'Go', valueId: 'missing', condition: null },
                ],
            },
            ['[choice: Mood 5s below]', '> Stay = Calm [if: Mood is Calm] [timeout]', '> Go = ?'],
        ],
        ['an ask', { id: 'ask', type: 'ask', askedNameId: 'hero' }, ['[ask: Hero = Sam]']],
        [
            'a condition',
            {
                id: 'condition',
                type: 'condition',
                branches: [{ id: 'if', condition: isCalm, nodes: [{ id: 'break', type: 'break' }] }, { id: 'else', condition: null, nodes: [] }],
            },
            ['[if: Mood is Calm]', '<break>', '[else]', '[end]'],
        ],
        [
            'a condition always played',
            { id: 'condition', type: 'condition', branches: [{ id: 'if', condition: null, nodes: [{ id: 'break', type: 'break' }] }] },
            ['<break>'],
        ],
        ['a loop', { id: 'loop', type: 'loop', nodes: [] }, ['[loop]', '[end]']],
        ['a break', { id: 'break', type: 'break' }, ['[break]']],
        ['a scene played', { id: 'play', type: 'play', sceneId: 'scene' }, ['[play: Rooftop talk]']],
        ['a value set', { id: 'set', type: 'set', decisionId: 'mood', valueId: 'angry' }, ['[set: Mood = Angry]']],
        ['a counter added to', { id: 'count', type: 'count', counterId: 'gold', operation: 'add', amount: 25 }, ['[add: Gold 0.25]']],
        [
            'a counter set at random',
            { id: 'count', type: 'count', counterId: 'gold', operation: 'random', amount: 100, maximum: 300 },
            ['[set: Gold = random 1.00 3.00]'],
        ],
        ['a counter set', { id: 'count', type: 'count', counterId: 'gold', operation: 'set', amount: 0 }, ['[set: Gold = 0.00]']],
        ['a value unset', { id: 'unset', type: 'unset', decisionId: 'mood', valueId: 'calm' }, ['[unset: Mood = Calm]']],
        ['a decision unset', { id: 'unset', type: 'unset', decisionId: 'mood', valueId: null }, ['[unset: Mood]']],
        ['an ending', { id: 'ending', type: 'ending', endingId: 'gone' }, ['[ending: Gone]']],
        ['a memory forgotten', { id: 'remember', type: 'remember', memoryId: 'secret', forget: true }, ['[forget: Secret]']],
        ['a definition', { id: 'definition', type: 'definition', kind: 'style', definedId: 'whisper' }, ['[style: Whisper = italic, small]']],
        ['a definition the project lacks', { id: 'definition', type: 'definition', kind: 'style', definedId: 'gone' }, []],
    ])('writes %s', (_name, node, expected) => {
        expect(linesOf(node)).toEqual(expected)
    })

    it('writes an ending with what players read of it in the language written', () => {
        expect(linesOf({ id: 'ending', type: 'ending', endingId: 'gone' }, 'fr')).toEqual(['[ending: Gone = Partie]'])
    })
})
