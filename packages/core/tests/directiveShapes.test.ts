import { describe, expect, it } from 'vitest'
import { BLOCK_HANDLERS } from '../src/importer/controlBlocks'
import { MARK_HANDLERS } from '../src/importer/controlMarks'
import { BARE_DIRECTIVE_NAMES, CHARACTER_DIRECTIVE_NAMES, DIRECTIVE_ALIASES, REFUSED_DIRECTIVE_NAMES } from '../src/importer/directiveShapes'
import { CONTROL_DIRECTIVE_NAMES } from '../src/importer/readControl'
import { STAGE_HANDLERS, STAGE_KEYWORDS } from '../src/importer/stageDirectives'

const isKnown = (name: string) => STAGE_KEYWORDS.includes(name) || CONTROL_DIRECTIVE_NAMES.has(name)

describe('the shapes of the directives', () => {
    it('name the bare directives, the other spellings, the refused ones and those about a character', () => {
        expect([...BARE_DIRECTIVE_NAMES]).toEqual(['else', 'end', 'loop', 'break', 'clear', 'timeout', 'check party'])
        expect(DIRECTIVE_ALIASES).toEqual({ background: 'bg', cg: 'illustration', 'end if': 'end' })
        expect([...REFUSED_DIRECTIVE_NAMES]).toEqual(['label', 'jump'])
        expect([...CHARACTER_DIRECTIVE_NAMES]).toEqual(['enter', 'exit', 'move'])
    })

    it('name only directives the import knows', () => {
        const named = [...BARE_DIRECTIVE_NAMES, ...Object.entries(DIRECTIVE_ALIASES).flat(), ...REFUSED_DIRECTIVE_NAMES, ...CHARACTER_DIRECTIVE_NAMES]

        expect(named.filter(name => !isKnown(name))).toEqual([])
    })

    it('read each other spelling as the directive it stands for', () => {
        const handlerOf = (name: string) => STAGE_HANDLERS[name] ?? BLOCK_HANDLERS[name]

        for (const [alias, spelling] of Object.entries(DIRECTIVE_ALIASES)) {
            expect(handlerOf(alias)).toBe(handlerOf(spelling))
        }
    })

    it('refuse label and jump alike', () => {
        expect(MARK_HANDLERS.label).toBe(MARK_HANDLERS.jump)
    })
})
