import { decisionChoosingPicture } from '../format/valueTags'
import { listsOf } from '../format/lists'
import { languagesOf } from '../format/languages'
import { shownWhileNotZero, type ChapterDocument, type ProjectDocument, type StoredCondition, type StoredNode } from '../format/storyFormat'
import { commandsOf, flattenStoredNodes } from '../format/storyNodes'
import { STYLE_PROPERTIES_OF_1_1 } from '../format/textStyles'
import { isAskableName, placeholdersAsWritten } from '../format/textValues'
import { drawsNumbers } from '../format/drawsNumbers'
import { normalizeName } from '../format/names'

/** The conditions a node tests: its branches', or its options'. */
function conditionsOf(node: StoredNode): StoredCondition[] {
    return node.type === 'condition' ? node.branches.flatMap(branch => branch.condition === null ? [] : [branch.condition])
        : node.type === 'choice' ? node.options.flatMap(option => option.condition === null ? [] : [option.condition]) : []
}

/** Whether a condition compares two counters, `Money >= {Bet}`, which Datajack 2.0 does not read. */
function comparesCounters(condition: StoredCondition): boolean {
    return condition.type === 'counter' ? condition.otherCounterId !== undefined
        : condition.type === 'and' || condition.type === 'or' ? condition.conditions.some(comparesCounters) : false
}

/**
 * The oldest format that holds the game, so that players who have not updated Datajack can still
 * play what it draws. The default is 1.1, which Datajack 1.0 reads. A game needs a later format when
 * it uses something an older Datajack would refuse, not merely leave out:
 * - a style property Datajack 1.0 does not know, or a font file: 1.2 (Datajack 1.1);
 * - counters, voices and videos: 1.3 (Datajack 1.2);
 * - names asked for, timed choices and captions: 1.4 (Datajack 1.3);
 * - numbers drawn at random, and values other than names in the text, which an older player would
 *   show as written: 1.5 (Datajack 1.4);
 * - several languages, memories forgotten, lasting values, and timed choices that offer the option
 *   waiting takes: 2.0 (Datajack 2.0).
 *
 * An older player leaves out the rest of what it does not know: the CSS and title cards for 1.0,
 * the journal for 1.4.
 */
export function playerFormatVersion(project: ProjectDocument, documents: readonly ChapterDocument[] = []): string {
    // An older Datajack refuses the nodes, conditions, commands and files it does not know: told the
    // game is newer, its player knows to update.
    const askedNames = new Set(project.askedNames.map(asked => normalizeName(asked.name)))
    // Datajack 1.3 shows a name asked for when it is written exactly as `{Hero}`. It shows anything
    // else in braces as written.
    const showsNewerValues = (text: string) => text.includes('{{')
        || placeholdersAsWritten(text).some(name => !isAskableName(name) || !askedNames.has(normalizeName(name)))
    // An older Datajack would read a forget as a remember, hide the option waiting takes, and carry nothing over.
    const needsDatajack20 =
        languagesOf(project).length > 1
        || project.decisions.some(decision => decision.lasting === true)
        || project.counters.some(counter => counter.lasting === true)
        || documents.some(document =>
            flattenStoredNodes(document.nodes).some(
                node => (node.type === 'remember' && node.forget === true) || (node.type === 'choice' && node.timeLimitMs !== undefined),
            ))

    const laterFormat = formatAfter32(project, documents)

    if (laterFormat !== null) {
        return laterFormat
    }
    // Datajack 3.1 does not know a part played as a game or forward only, a grid's caption, nor the
    // clock's `now`: it would refuse them.
    const needsDatajack32Node = (node: StoredNode) =>
        (node.type === 'grid' && (node.caption !== undefined || node.markCounterId !== undefined))
        || commandsOf(node).some(command => command.type === 'gameMode' || command.type === 'noGoingBack')

    if (
        project.counters.some(counter => counter.clock === 'now')
        || project.characterFraming !== undefined
        || project.characters.some(character => character.framing !== undefined)
        || documents.some(document => flattenStoredNodes(document.nodes).some(needsDatajack32Node))
    ) {
        return '3.2'
    }

    // Datajack 3.0 does not turn a picture over: it would refuse the tag.
    if (
        documents.some(document =>
            flattenStoredNodes(document.nodes).some(node =>
                commandsOf(node).some(command => command.type === 'expression' && command.turn !== undefined)))
    ) {
        return '3.1'
    }

    // Datajack 2 does not know lists.
    if (listsOf(project).length > 0) {
        return '3.0'
    }
    // An older Datajack refuses a node or command it does not know, and would count a counter's
    // hundredths as whole numbers.
    const needsDatajack21Node = (node: StoredNode) => node.type === 'askNumber' || node.type === 'draw' || node.type === 'copy'
        || (node.type === 'count' && node.from !== undefined)
        || conditionsOf(node).some(comparesCounters)
        || commandsOf(node).some(command => command.type === 'continued' || decisionChoosingPicture(command) !== null)
    const needsDatajack21 = project.counters.some(counter => (counter.decimals ?? 0) > 0 || counter.clock !== undefined)
        || project.characters.some(character => character.picturesFrom !== undefined)
        || documents.some(document => flattenStoredNodes(document.nodes).some(needsDatajack21Node))

    if (needsDatajack21) {
        return '2.1'
    }

    if (needsDatajack20) {
        return '2.0'
    }
    const needsDatajack14 = project.frames.textBox !== null || project.frames.namePlate !== null
        || project.characters.some(character => character.nameColor !== undefined || showsNewerValues(character.name))
        || drawsNumbers(documents)
        || documents.some(document => flattenStoredNodes(document.nodes).some(node => textsShownBy(node).some(showsNewerValues)))

    if (needsDatajack14) {
        return '1.5'
    }
    const needsDatajack13 = project.askedNames.length > 0
        || project.videos.some(video => video.captionsAssetId !== undefined)
        || documents.some(document => flattenStoredNodes(document.nodes).some(node => node.type === 'choice' && node.timeLimitMs !== undefined))

    if (needsDatajack13) {
        return '1.4'
    }
    const needsDatajack12 =
        project.counters.length > 0
        || project.videos.length > 0
        || documents.some(document =>
            flattenStoredNodes(document.nodes).some(node => commandsOf(node).some(command => command.type === 'voice')))

    if (needsDatajack12) {
        return '1.3'
    }
    // Datajack 1.0 takes a font file for a misplaced file.
    const needsDatajack11 = project.fonts.some(font => font.assetId !== null)
        || project.styles.some(style => style.properties.some(property => !STYLE_PROPERTIES_OF_1_1.includes(property)))

    return needsDatajack11 ? '1.2' : '1.1'
}

/** The format of a game that uses what came after Datajack 3.2, which it would play wrongly. Null for a game that does not. */
function formatAfter32(project: ProjectDocument, documents: readonly ChapterDocument[]): string | null {
    const usesNode = (test: (node: StoredNode) => boolean) => documents.some(document => flattenStoredNodes(document.nodes).some(test))

    // Datajack 3.12 would leave space between the tiles of a grid meant edge to edge, and does not know a
    // code asked for: it would refuse the node.
    if (usesNode(node => (node.type === 'grid' && node.edgeToEdge === true) || node.type === 'askCode')) {
        return '3.13'
    }

    // Datajack 3.6 would leave out of the journal the counters shown while not zero, even when they are not.
    if (shownWhileNotZero(project.shown).length > 0) {
        return '3.7'
    }

    // Datajack 3.2 does not know a gauge, and would leave options meant below in the middle.
    return usesNode(node => node.type === 'gauge' || (node.type === 'choice' && node.below === true)) ? '3.3' : null
}

/** The texts a node shows players, where `{…}` may stand. */
function textsShownBy(node: StoredNode): string[] {
    return node.type === 'page' ? [node.text] : node.type === 'choice' ? node.options.map(option => option.text) : []
}
