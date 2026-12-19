import { CHOICE_HANDLERS } from './controlChoices'
import { BLOCK_HANDLERS } from './controlBlocks'
import type { ControlContext, ControlHandler } from './controlContext'
import { DECLARATION_HANDLERS } from './controlDeclarations'
import { DUNGEON_HANDLERS } from './controlDungeons'
import { DUNGEON_SENTENCE_HANDLERS } from './controlDungeonSentences'
import { MARK_HANDLERS } from './controlMarks'
import { VALUE_HANDLERS } from './controlValues'
import type { Directive } from './importTypes'
import { argumentText } from './readControl'

/** How each control directive is read, by its name: one per name of `CONTROL_DIRECTIVE_NAMES`. */
export const CONTROL_HANDLERS: Readonly<Record<string, ControlHandler>> = {
    ...DECLARATION_HANDLERS,
    ...VALUE_HANDLERS,
    ...CHOICE_HANDLERS,
    ...BLOCK_HANDLERS,
    ...MARK_HANDLERS,
    ...DUNGEON_HANDLERS,
    ...DUNGEON_SENTENCE_HANDLERS,
}

/** Reads a control directive alone on its line into the import under way. */
export function readControlDirective(directive: Directive, line: number, context: ControlContext) {
    CONTROL_HANDLERS[directive.name]?.({ directive, text: argumentText(directive), line }, context)
}
