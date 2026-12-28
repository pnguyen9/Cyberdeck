import { decisionChoosingPicture, joinsWordsToValue } from '../format/valueTags'
import { listsOf } from '../format/lists'
import { dungeonsOf } from '../format/dungeons'
import { languagesOf } from '../format/languages'
import {
    shownWhileNotZero,
    type ChapterDocument,
    type ProjectDocument,
    type StageCommand,
    type StoredCondition,
    type StoredNode,
} from '../format/storyFormat'
import { commandsOf, flattenStoredNodes, textsShownBy } from '../format/storyNodes'
import { STYLE_PROPERTIES_OF_1_1 } from '../format/textStyles'
import { isAskableName, placeholdersAsWritten } from '../format/textValues'
import { readAgreement } from '../format/grammaticalGender'
import { drawsNumbers } from '../format/drawsNumbers'
import { normalizeName } from '../format/names'
import { cardOfValue } from '../format/foeCounters'

/** What the rules read: the project, its chapters, and every node and condition in them. */
interface GameParts {
    project: ProjectDocument
    documents: readonly ChapterDocument[]
    nodes: readonly StoredNode[]
    /** Every condition, those inside an `and` or an `or` included, of the chapters, branches and options. */
    conditions: readonly StoredCondition[]
}

/** A format, and what in a game needs it: something an older Datajack would refuse or play wrongly. */
interface FormatRule {
    format: string
    needs: (game: GameParts) => boolean
}

/** The conditions a node tests: its branches', or its options'. */
function conditionsOf(node: StoredNode): StoredCondition[] {
    return node.type === 'condition' ? node.branches.flatMap(branch => branch.condition === null ? [] : [branch.condition])
        : node.type === 'choice' ? node.options.flatMap(option => option.condition === null ? [] : [option.condition]) : []
}

/** The condition and, for an `and` or an `or`, every condition inside it, at any depth. */
function conditionParts(condition: StoredCondition): StoredCondition[] {
    return condition.type === 'and' || condition.type === 'or'
        ? [condition, ...condition.conditions.flatMap(conditionParts)]
        : [condition]
}

/** Datajack 1.3 shows a name asked for when it is written exactly as `{Hero}`. It shows anything else in braces as written. */
function showsNewerValues({ project, nodes }: GameParts): boolean {
    const askedNames = new Set(project.askedNames.map(asked => normalizeName(asked.name)))
    const isNewer = (text: string) => text.includes('{{')
        || placeholdersAsWritten(text).some(name => !isAskableName(name) || !askedNames.has(normalizeName(name)))

    return project.characters.some(character => isNewer(character.name)) || nodes.some(node => textsShownBy(node).some(isNewer))
}

/** Words players read in each language for a decision's value, a name in the Journal, a character, or the game's name and description: 3.13's. */
function hasWordsByLanguage(project: ProjectDocument): boolean {
    return project.shown.names !== undefined || project.details.inLanguages !== undefined
        || project.decisions.some(decision => decision.values.some(value => value.shownAs !== undefined))
        || project.characters.some(character => character.named !== undefined)
}

/** A party, foes, a frame or an overlay on a character, a shake or a flash aimed at one, a party checked or a place named: 3.13's. */
function needsFightPieces(command: StageCommand): boolean {
    return command.type === 'party' || command.type === 'foes' || command.type === 'removeFoes' || command.type === 'frame' || command.type === 'overlay'
        || command.type === 'checkParty' || command.type === 'place'
        || ((command.type === 'shake' || command.type === 'flash') && command.characterId !== undefined)
}

/** A card added to the foes, or a card named by a decision's value, `[flash: red on {Aim}]`: 3.14's. */
function namesCardByValue(command: StageCommand): boolean {
    return command.type === 'addFoe' || (command.type === 'removeFoes' && command.cardsFrom !== undefined)
        || ((command.type === 'shake' || command.type === 'flash' || command.type === 'frame' || command.type === 'overlay') && command.cardFrom !== undefined)
}

/** A grammatical gender given a value or a character, or a line agreeing with one, `{Aim: ébloui | éblouie}`: 3.15's. */
function agreesInGender({ project, documents, nodes }: GameParts): boolean {
    const translated = documents.flatMap(document => Object.values(document.translations ?? {}).flatMap(translation => flattenStoredNodes(translation.nodes)))
    const dungeonLines = dungeonsOf(project).flatMap(dungeon => [
        ...dungeon.marks.flatMap(mark => Object.values(mark.line ?? {})),
        ...Object.values(dungeon.everyStep?.line ?? {}),
    ])
    const agrees = (text: string) => placeholdersAsWritten(text).some(written => readAgreement(written) !== null)

    return project.decisions.some(decision => decision.values.some(value => value.gender !== undefined))
        || project.characters.some(character => character.gender !== undefined)
        || dungeonLines.some(agrees)
        || [...nodes, ...translated].some(node => textsShownBy(node).some(agrees) || (node.type === 'observe' && agrees(node.otherwise ?? '')))
}

/** The decisions that may hold a card picked: those a choice on cards sets, and those copied from one, `[set: Marked = {Aim}]`. */
function decisionsHoldingCards(nodes: readonly StoredNode[]): Set<string> {
    const holding = new Set(nodes.flatMap(node => node.type === 'choice' && node.onCards !== undefined ? [node.decisionId] : []))
    const copies = nodes.flatMap(node => node.type === 'copy' ? [node] : [])
    let grown = true

    while (grown) {
        const before = holding.size

        copies.filter(copy => holding.has(copy.fromDecisionId)).forEach(copy => holding.add(copy.decisionId))
        grown = holding.size > before
    }
    return holding
}

/** A test of a card picked, `[if: Aim is Rat A]`, true while the decision holds that card: 3.15's. */
function testsCardPicked({ project, nodes, conditions }: GameParts): boolean {
    const holding = decisionsHoldingCards(nodes)

    return conditions.some(condition => condition.type === 'is' && holding.has(condition.decisionId)
        && cardOfValue(project, condition.decisionId, condition.valueId) !== undefined)
}

/**
 * The formats a game may need, newest first. An older Datajack refuses the nodes, conditions, commands
 * and files it does not know: told the game is newer, its player knows to update.
 */
const FORMAT_RULES: readonly FormatRule[] = [
    // Datajack 3.19 would lay an overlay added to a character in place of those there, and one taken away over it.
    { format: '3.20', needs: ({ nodes }) => nodes.some(node => commandsOf(node).some(command => command.type === 'overlay' && command.change !== undefined)) },
    // Datajack 3.17 would find nothing to observe where a mark plays also when observed, and would stand a picture meant
    // to lie on the floor upright.
    {
        format: '3.18',
        needs: ({ project }) => dungeonsOf(project).some(dungeon =>
            dungeon.marks.some(mark => mark.alsoObserved === true || mark.showOnFloor === true)),
    },
    // Datajack 3.16 would refuse a list given the names of the party's members, `members of the party`.
    { format: '3.17', needs: ({ nodes }) => nodes.some(node => node.type === 'list' && node.change.type === 'members') },
    // Datajack 3.15 would show a gauge meant for the party check, `on the party`, in a corner of the stage.
    { format: '3.16', needs: ({ nodes }) => nodes.some(node => node.type === 'gauge' && node.shown?.onParty === true) },
    // Datajack 3.14 would show a line agreeing with a value's gender, `{Aim: ébloui | éblouie}`, as written, and would
    // find a decision holding a card picked never to be the value named like that card, `Aim is Rat A`.
    { format: '3.15', needs: game => agreesInGender(game) || testsCardPicked(game) },
    // Datajack 3.13 would refuse foes' stats, a card added to the foes, a test of the foes left and a card named by a
    // value, `on {Aim}`, and would offer no card in a choice on cards with no option naming one.
    {
        format: '3.14',
        needs: ({ project, nodes, conditions }) => (project.foeStats ?? []).length > 0
            || conditions.some(condition => condition.type === 'noFoes')
            || nodes.some(node => (node.type === 'choice' && node.onCards !== undefined && node.options.every(option => option.cancel === true))
                || (node.type === 'gauge' && node.shown?.cardFrom !== undefined)
                || commandsOf(node).some(namesCardByValue)),
    },
    // Datajack 3.12 would leave space between the tiles of a grid meant edge to edge, does not know a
    // code asked for or a walk, which it would refuse, and would leave a dungeon out. It would also take the buttons of a
    // choice meant to stay as pressable at once, the staging after a pick played all together, and show a street's
    // buildings as a column of options. It does not know a sort, a party, a frame or an overlay on a character, which it would
    // refuse, and would shake or flash the whole stage for an effect aimed at one character, and show a gauge meant
    // for a party card in a corner. It would refuse a scene stopping a walk or moving the party, and foes' cards; it would show
    // a choice on cards as a column of options and its Back option as any other. It would show decisions' values and the
    // Journal's and characters' names as the story names them, and the game's name and description in the story's first
    // language only. It would show a picture named with words joined to a value, `attack-{Foe}`, as the first value's,
    // whatever the value, and would refuse a place heading the text box or a party checked full screen.
    {
        format: '3.13',
        needs: ({ project, nodes }) => dungeonsOf(project).length > 0 || hasWordsByLanguage(project)
            || nodes.some(node => (node.type === 'grid' && node.edgeToEdge === true)
                || node.type === 'askCode' || node.type === 'walk' || node.type === 'stopWalking' || node.type === 'placeParty' || node.type === 'observe'
                || (node.type === 'choice' && (node.buttonsStay === true || node.streetCharacterId !== undefined || node.onCards !== undefined
                    || node.options.some(option => option.cancel === true)))
                || (node.type === 'list' && node.change.type === 'places')
                || (node.type === 'gauge' && node.shown?.characterId !== undefined)
                || commandsOf(node).some(command => needsFightPieces(command) || joinsWordsToValue(command))),
    },
    // Datajack 3.6 would leave out of the journal the counters shown while not zero, even when they are not.
    { format: '3.7', needs: ({ project }) => shownWhileNotZero(project.shown).length > 0 },
    // Datajack 3.2 does not know a gauge, and would leave options meant below in the middle. Datajack 3.2.0
    // reads format 3.2 but compares a list's size with 0 where the condition names a counter, `Cards size < {Cut}`.
    {
        format: '3.3',
        needs: ({ nodes, conditions }) =>
            nodes.some(node => node.type === 'gauge' || (node.type === 'choice' && node.below === true))
            || conditions.some(condition => condition.type === 'listSize' && condition.otherCounterId !== undefined),
    },
    // Datajack 3.1 does not know a part played as a game or forward only, a grid's caption, nor the
    // clock's `now`: it would refuse them.
    {
        format: '3.2',
        needs: ({ project, nodes }) =>
            project.counters.some(counter => counter.clock === 'now')
            || project.characterFraming !== undefined
            || project.characters.some(character => character.framing !== undefined)
            || nodes.some(node =>
                (node.type === 'grid' && (node.caption !== undefined || node.markCounterId !== undefined))
                || commandsOf(node).some(command => command.type === 'gameMode' || command.type === 'noGoingBack')),
    },
    // Datajack 3.0 does not turn a picture over: it would refuse the tag.
    {
        format: '3.1',
        needs: ({ nodes }) => nodes.some(node => commandsOf(node).some(command => command.type === 'expression' && command.turn !== undefined)),
    },
    // Datajack 2 does not know lists.
    { format: '3.0', needs: ({ project }) => listsOf(project).length > 0 },
    // Datajack 2.0 refuses a node or command it does not know, would count a counter's hundredths as whole
    // numbers, and does not compare two counters, `Money >= {Bet}`.
    {
        format: '2.1',
        needs: ({ project, nodes, conditions }) =>
            project.counters.some(counter => (counter.decimals ?? 0) > 0 || counter.clock !== undefined)
            || project.characters.some(character => character.picturesFrom !== undefined)
            || conditions.some(condition => condition.type === 'counter' && condition.otherCounterId !== undefined)
            || nodes.some(node =>
                node.type === 'askNumber' || node.type === 'draw' || node.type === 'copy'
                || (node.type === 'count' && node.from !== undefined)
                || commandsOf(node).some(command => command.type === 'continued' || decisionChoosingPicture(command) !== null)),
    },
    // Datajack 1.4 would read a forget as a remember, hide the option waiting takes, carry nothing over, and
    // play one language only.
    {
        format: '2.0',
        needs: ({ project, nodes }) =>
            languagesOf(project).length > 1
            || project.decisions.some(decision => decision.lasting === true)
            || project.counters.some(counter => counter.lasting === true)
            || nodes.some(node => (node.type === 'remember' && node.forget === true) || (node.type === 'choice' && node.timeLimitMs !== undefined)),
    },
    // Datajack 1.3 does not know frames, a name's colour or numbers drawn at random, and shows values
    // other than names as written.
    {
        format: '1.5',
        needs: game =>
            game.project.frames.textBox !== null || game.project.frames.namePlate !== null
            || game.project.characters.some(character => character.nameColor !== undefined)
            || drawsNumbers(game.documents, game.project)
            || showsNewerValues(game),
    },
    // Datajack 1.2 does not know names asked for, timed choices or captions.
    {
        format: '1.4',
        needs: ({ project, nodes }) =>
            project.askedNames.length > 0
            || project.videos.some(video => video.captionsAssetId !== undefined)
            || nodes.some(node => node.type === 'choice' && node.timeLimitMs !== undefined),
    },
    // Datajack 1.1 does not know counters, videos or voices.
    {
        format: '1.3',
        needs: ({ project, nodes }) =>
            project.counters.length > 0 || project.videos.length > 0 || nodes.some(node => commandsOf(node).some(command => command.type === 'voice')),
    },
    // Datajack 1.0 does not know the style properties added since, and takes a font file for a misplaced file.
    {
        format: '1.2',
        needs: ({ project }) =>
            project.fonts.some(font => font.assetId !== null)
            || project.styles.some(style => style.properties.some(property => !STYLE_PROPERTIES_OF_1_1.includes(property))),
    },
]

/**
 * The oldest format that holds the game, so that players who have not updated Datajack can still
 * play what it draws: the format of the first rule of `FORMAT_RULES` the game needs, or 1.1, which
 * Datajack 1.0 reads. A game needs a later format when it uses something an older Datajack would
 * refuse or play wrongly, not merely leave out: an older player leaves out the CSS and title cards
 * for 1.0, the journal for 1.4.
 */
export function playerFormatVersion(project: ProjectDocument, documents: readonly ChapterDocument[] = []): string {
    const nodes = documents.flatMap(document => flattenStoredNodes(document.nodes))
    const conditions = [...documents.flatMap(document => document.condition === undefined ? [] : [document.condition]), ...nodes.flatMap(conditionsOf)]
        .flatMap(conditionParts)
    const game: GameParts = { project, documents, nodes, conditions }

    return FORMAT_RULES.find(rule => rule.needs(game))?.format ?? '1.1'
}
