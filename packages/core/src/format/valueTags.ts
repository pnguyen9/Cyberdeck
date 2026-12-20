import { nameOf, normalizeName } from './names'
import type { ProjectDocument, StageCommand, ValueAround } from './storyFormat'

/**
 * Tags whose picture a decision names, `[card1: {Drawn}]`, `[bg: {Place}]`: the expression,
 * background or illustration shown is the one named like the value the decision holds when the tag
 * plays. A name may join words around the value, `[foe: attack-{Foe}]`, which shows `attack-rat` while
 * `Foe` holds `rat`. The entries for every value are made with the tag, so that each waits for its file.
 */

/** A name in braces, as a tag writes a value: `{Drawn}` → `Drawn`. Null for an ordinary name. */
export function valueNamedIn(word: string): string | null {
    return /^\{([^{}]+)\}$/.exec(word.trim())?.[1]?.trim() ?? null
}

/**
 * A picture's name holding a value in braces, `attack-{Foe}` → the decision `Foe`, with `attack-` before it. Null for
 * an ordinary name, or one holding several values.
 */
export function valuePictureIn(word: string): { decision: string; around: ValueAround } | null {
    const parts = /^([^{}]*)\{([^{}]+)\}([^{}]*)$/.exec(word.trim())

    if (parts === null) {
        return null
    }
    const [, before = '', decision = '', after = ''] = parts

    return { decision: decision.trim(), around: { before, after } }
}

/** A value's picture name, with the words a tag writes around it. */
export function pictureNameOf(valueName: string, around: ValueAround | undefined): string {
    return around === undefined ? valueName : `${around.before}${valueName}${around.after}`
}

/** The commands a decision's value may choose a picture for. */
type ValueCommand = Extract<StageCommand, { type: 'enter' | 'expression' | 'background' | 'illustration' }>

function isValueCommand(command: StageCommand): command is ValueCommand & { from: string } {
    return (command.type === 'enter' || command.type === 'expression' || command.type === 'background' || command.type === 'illustration')
        && command.from !== undefined
}

/** Whether a command's picture joins words to a value, `[foe: attack-{Foe}]`. */
export function joinsWordsToValue(command: StageCommand): boolean {
    return isValueCommand(command) && command.around !== undefined
}

/** The decision whose value names the picture a command shows. Null for a picture named as such. */
export function decisionChoosingPicture(command: StageCommand): string | null {
    return isValueCommand(command) ? command.from : null
}

/** The pictures a command may show: the backgrounds, the illustrations, or its character's expressions. */
function picturesFor(command: ValueCommand, project: ProjectDocument): readonly { id: string; name: string }[] {
    switch (command.type) {
        case 'background':
            return project.backgrounds
        case 'illustration':
            return project.illustrations
        case 'enter':
        case 'expression':
            return project.characters.find(character => character.id === command.characterId)?.expressions ?? []
    }
}

/** The entries such a tag may show, one per value of its decision: what it uses, and what a game must carry. */
export function entriesNamedByValue(command: StageCommand, project: ProjectDocument): string[] {
    if (!isValueCommand(command)) {
        return []
    }
    const values = project.decisions.find(decision => decision.id === command.from)?.values ?? []

    return values.flatMap(value => picturesOfValue(command, project, value.name)).map(entry => entry.id)
}

/** The pictures a tag choosing by value shows for a value so named: those named like it, with the words around it. */
export function picturesOfValue(command: StageCommand, project: ProjectDocument, valueName: string): readonly { id: string; name: string }[] {
    if (!isValueCommand(command)) {
        return []
    }
    const wanted = normalizeName(pictureNameOf(valueName, command.around))

    return picturesFor(command, project).filter(entry => normalizeName(entry.name) === wanted)
}

/**
 * The command as it plays. Its picture is the one named like the value the decision holds, with the words around
 * it. While the decision holds no value, or one naming no picture, it is the first value's picture.
 */
export function withValueChosen(
    command: StageCommand,
    project: ProjectDocument,
    decisions: Readonly<Record<string, readonly string[]>>,
): StageCommand {
    if (!isValueCommand(command)) {
        return command
    }
    const decision = project.decisions.find(candidate => candidate.id === command.from)
    const valueId = Object.hasOwn(decisions, command.from) ? decisions[command.from]?.[0] : undefined
    const valueName = decision?.values.find(value => value.id === valueId)?.name

    if (valueName === undefined) {
        return command
    }
    const pictureId = picturesOfValue(command, project, valueName)[0]?.id

    if (pictureId === undefined) {
        return command
    }

    switch (command.type) {
        case 'background':
            return { ...command, backgroundId: pictureId }
        case 'illustration':
            return { ...command, illustrationId: pictureId }
        case 'enter':
        case 'expression':
            return { ...command, expressionId: pictureId }
    }
}

/** How the tag writes the picture it shows by a value, `{Drawn}`. Null for a picture named as such. */
export function valueWritten(command: StageCommand, project: ProjectDocument): string | null {
    if (!isValueCommand(command)) {
        return null
    }
    return pictureNameOf(`{${nameOf(project.decisions, command.from)}}`, command.around)
}
