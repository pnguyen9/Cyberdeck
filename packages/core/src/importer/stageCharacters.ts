import { readPictureTurn } from './pictureTurn'
import type { StageHandler } from './stageInstruction'
import { leadingCharacterWordCount, readArgumentWords, wordsBeforeFirstKeyword } from './stageWords'

const readEnter: StageHandler = ({ directive }, vocabulary) => {
    const words = directive.arguments
    const characterWordCount = leadingCharacterWordCount(words, vocabulary)
    const read = readArgumentWords(words.slice(characterWordCount), 'enter', vocabulary)

    if (characterWordCount === 0 || read === null) {
        return null
    }
    return {
        type: 'enter',
        character: words.slice(0, characterWordCount).join(' '),
        position: read.position,
        facing: read.facing,
        depth: read.depth,
        expression: read.expression,
        animation: read.animation,
    }
}

const readExit: StageHandler = ({ directive }, vocabulary) => {
    const words = directive.arguments
    const nameWordCount = wordsBeforeFirstKeyword(words, vocabulary)
    const read = readArgumentWords(words.slice(nameWordCount), 'exit', vocabulary)
    const character = words.slice(0, nameWordCount).join(' ')

    return character === '' || read === null ? null : { type: 'exit', character, animation: read.animation }
}

/** A move needs somewhere to go: a position, a depth, or both. */
const readMove: StageHandler = ({ directive }, vocabulary) => {
    const words = directive.arguments
    const nameWordCount = wordsBeforeFirstKeyword(words, vocabulary)
    const read = readArgumentWords(words.slice(nameWordCount), 'move', vocabulary)
    const character = words.slice(0, nameWordCount).join(' ')

    if (character === '' || read === null || read.position === null && read.depth === null) {
        return null
    }
    return { type: 'move', character, position: read.position, depth: read.depth, animation: read.animation }
}

/** Characters entering, leaving and moving, by directive name. */
export const CHARACTER_HANDLERS: Readonly<Record<string, StageHandler>> = {
    enter: readEnter,
    exit: readExit,
    move: readMove,
}

/**
 * A directive whose name is no keyword: the character it names changes picture, `[marie: surprised]`,
 * or turns one over, `[card: {Drawn} flip 0.4s wait]`.
 */
export const readExpressionChange: StageHandler = ({ directive, text }) => {
    if (text === '') {
        return null
    }
    const turned = readPictureTurn(text)

    return turned === null
        ? { type: 'expression', character: directive.name, expression: text, turn: null }
        : { type: 'expression', character: directive.name, expression: turned.expression, turn: turned.turn }
}
