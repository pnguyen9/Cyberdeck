import { savedAmount, unitsFromSaved } from '../format/counterNumbers'
import { listsOf } from '../format/lists'
import { entryNamed } from '../format/formerNames'
import { cardName, cardNamed } from '../format/cardNames'
import { cardCounterNamed, cardCounterOf, cardValueId, cardValueNames } from '../format/foeCounters'
import { givenName, withValues } from '../format/textValues'
import { valuesReader } from '../runtime/storyValues'
import type { Counter, Facing, FadeColor, GaugeColor, GaugePlace, ProjectDocument, StoredAskBound, TintName } from '../format/storyFormat'
import { flattenStoredNodes, textsShownBy } from '../format/storyNodes'
import type { PlayableStory } from '../runtime/playableStory'
import { drawsNumbers } from '../format/drawsNumbers'
import type { SeedSource } from '../runtime/chance'
import { chaptersInOrder } from '../runtime/playableStory'
import {
    EMPTY_STAGE,
    type CharacterOnStage,
    type GaugeOnStage,
    type StageLock,
} from '../runtime/stageState'
import type { RuntimeState } from '../runtime/runtimeState'
import type { LastingValues } from '../runtime/profileValues'
import type { CounterState, DecisionState, NameState } from '../runtime/playerSnapshot'
import { required } from '../shared/required'
import { withoutEntry } from '../shared/omit'
import { dungeonStatesFromSave, savedDungeons, type SavedDungeon } from './savedDungeons'
import { characterLayersFromSave, savedCharacterLayers, type SavedCharacterLayers } from './savedCharacterLayers'

/**
 * A save file: plain JSON a player can read, with names wherever a person might look. Editing it is
 * allowed, since the story is single-player and exploring branches is welcome.
 */
export interface SaveData {
    saveFormat: 1
    game: { id: string; name: string }
    savedAt: string
    /** Shown in the save list. */
    chapter: string | null
    excerpt: string
    /**
     * The page or choice shown. Null at the end of the story. Inside a scene, it holds the plays the
     * page was reached through.
     */
    page: { chapterId: string; nodeId: string; playedFrom?: string[] } | null
    /** Decision name → names of the values it holds. */
    decisions: Record<string, string[]>
    /** Counter name → its value, for the counters changed so far. Absent when none was. */
    counters?: Record<string, number>
    /** Asked name → the name the player gave, for the names given so far. Absent when none was. */
    names?: Record<string, string>
    /** List name → what it holds, for those changed so far. Since 3.0. */
    lists?: Record<string, string[]>
    /** Dungeon name → where the party stands in it, for the dungeons walked so far. Since 3.13. */
    dungeons?: Record<string, SavedDungeon>
    /** Where the draws of `random` stand. Absent from saves of games that never draw. */
    seed?: number
    /**
     * The stage when it was saved, as a small JPEG in a data URL, for the list of saves. Absent when it
     * could not be drawn.
     */
    picture?: string
    /** The language the game was played in, for a game of several: resumed in it. Since 2.0. */
    language?: string
    /**
     * The option last picked, at a point of the map, whose next choice is not reached yet: resuming the
     * save links that option to it, as if the game had never been left. Since 3.2.
     */
    arrivedBy?: { pointKey: string; optionId: string }
    /** The stage, the party's cards and the pictures laid on characters (since 3.13) included. */
    stage: SavedCharacterLayers & {
        background: string | null
        music: string | null
        /** `x` is in percent of the stage width. `facing` is null when left to the player. */
        characters: { name: string; expression: string; x: number; facing: Facing | null; depth?: 'near' | 'far' }[]
        /** Only when the screen is faded out, tinted, or the text over the whole screen. */
        cover?: FadeColor
        tint?: TintName
        /** What running out of chapters says, when the story wrote its own. */
        continued?: string
        /** The place heading the text box, `[place: …]`. Since 3.13. */
        place?: string
        /** In a part played as a game, `[game mode]`, or forward only, `[no going back]`: for good, or until an ending. */
        game?: StageLock
        locked?: StageLock
        text?: 'full'
        /** In full-screen text, the pages already on the screen, the saved one last. */
        screen?: string[]
        illustration?: string
        /** Counters shown as bars, by name: out of a number, or of the counter named. Since 3.3. */
        gauges?: SavedGauge[]
    }
    /** Every option picked, in order: the playthrough itself. */
    choices: { choiceId: string; optionId: string; decision: string; option: string }[]
}

export interface SavedGauge {
    counter: string
    of: number | { counter: string }
    place: GaugePlace
    color?: GaugeColor
    numbers?: true
    label?: string
    /** The card the bar stands on, by name: a party member's, `Bryn`, or a foe's, `Rat A`. Since 3.13. */
    on?: string
    /** The bar stands in the party check, `on the party`. Since 3.16. */
    onParty?: true
}

const EXCERPT_LENGTH = 140

/**
 * The decisions and counters of a state as a save holds them, by name: what a point of the map is
 * keyed by, without the rest of a save, which is slower to make.
 */
export function savedValues(
    story: PlayableStory,
    state: Pick<RuntimeState, 'decisions' | 'counters'>,
): Pick<SaveData, 'decisions' | 'counters'> {
    const { project } = story
    const decisionsById = new Map(project.decisions.map(decision => [decision.id, decision]))
    const countersById = new Map(project.counters.map(counter => [counter.id, counter]))
    const counters = Object.entries(state.counters).flatMap(([counterId, count]) => {
        const counter = countersById.get(counterId) ?? cardCounterOf(project, counterId)

        // The clock's counters are read again when the game resumes: a save keeps none.
        return counter === undefined || counter.clock !== undefined ? [] : [[counter.name, savedAmount(count, counter)] as const]
    })

    return {
        decisions: Object.fromEntries(Object.entries(state.decisions).flatMap(([decisionId, valueIds]) => {
            const decision = decisionsById.get(decisionId)

            return decision === undefined ? [] : [[
                decision.name,
                valueIds
                    .map(valueId => decision.values.find(value => value.id === valueId)?.name ?? cardValueNames(project, valueId)?.name)
                    .filter(name => name !== undefined),
            ]]
        })),
        ...(counters.length === 0 ? {} : { counters: Object.fromEntries(counters) }),
    }
}

export function toSave(story: PlayableStory, state: RuntimeState, savedAt: string): SaveData {
    const { project } = story
    const decisionsById = new Map(project.decisions.map(decision => [decision.id, decision]))
    const countersById = new Map(project.counters.map(counter => [counter.id, counter]))
    const listEntries = Object.entries(state.lists ?? {}).flatMap(([listId, items]) => {
        const list = listsOf(project).find(candidate => candidate.id === listId)

        return list === undefined ? [] : [[list.name, [...items]] as [string, string[]]]
    })
    const names = Object.entries(state.names).flatMap(([askedNameId, given]) => {
        const asked = project.askedNames.find(candidate => candidate.id === askedNameId)

        return asked === undefined ? [] : [[asked.name, given] as const]
    })
    const charactersById = new Map(project.characters.map(character => [character.id, character]))
    const chapter = chaptersInOrder(story).find(candidate => candidate.id === state.page?.chapterId)
    // Scenes included: a choice made in one is part of the playthrough too.
    const choices = story.chapters.flatMap(candidate => flattenStoredNodes(candidate.nodes).filter(node => node.type === 'choice'))
    const choicesById = new Map(choices.map(choice => [choice.id, choice]))
    const illustrationShown = project.illustrations.find(illustration => illustration.id === state.stage.illustrationId)

    return {
        saveFormat: 1,
        game: { id: project.id, name: project.name },
        savedAt,
        chapter: chapter?.title ?? null,
        excerpt: excerptAt(story, state),
        page: state.page,
        ...savedValues(story, state),
        ...(names.length === 0 ? {} : { names: Object.fromEntries(names) }),
        ...(listEntries.length === 0 ? {} : { lists: Object.fromEntries(listEntries) }),
        ...(state.dungeons === undefined ? {} : { dungeons: savedDungeons(project, state.dungeons) }),
        ...(drawsNumbers(story.chapters, story.project) ? { seed: state.seed } : {}),
        // A game of several languages is played in one, which `projectIn` made the story's locale.
        ...(story.project.languages.length > 1 ? { language: story.project.locale } : {}),
        stage: {
            background: project.backgrounds.find(background => background.id === state.stage.backgroundId)?.name ?? null,
            // A track played once is over, or nearly, by the time the save is loaded: the game goes on silent.
            music: (state.stage.musicOnce ?? 0) > 0 ? null : project.music.find(track => track.id === state.stage.musicId)?.name ?? null,
            characters: state.stage.characters.flatMap(onStage => {
                const character = charactersById.get(onStage.characterId)
                const expression = character?.expressions.find(candidate => candidate.id === onStage.expressionId)

                if (character === undefined || expression === undefined) {
                    return []
                }
                const depth = onStage.depth === 'middle' ? {} : { depth: onStage.depth }

                return [{ name: character.name, expression: expression.name, x: onStage.x, facing: onStage.facing, ...depth }]
            }),
            ...(state.stage.cover === null ? {} : { cover: state.stage.cover }),
            ...(state.stage.tint === null ? {} : { tint: state.stage.tint }),
            ...(state.stage.continuedText === null ? {} : { continued: state.stage.continuedText }),
            ...(state.stage.place === null ? {} : { place: state.stage.place }),
            ...(state.stage.gameMode === null ? {} : { game: state.stage.gameMode }),
            ...(state.stage.noGoingBack === null ? {} : { locked: state.stage.noGoingBack }),
            ...(state.stage.textMode === 'full' ? { text: 'full' as const, screen: [...state.stage.screenfulPageIds] } : {}),
            ...(state.stage.illustrationId === null ? {} : { illustration: illustrationShown?.name ?? '' }),
            ...savedCharacterLayers(project, state.stage),
            ...(state.stage.gauges.length === 0 ? {} : { gauges: state.stage.gauges.flatMap(({ counterId, look }): SavedGauge[] => {
                const counter = countersById.get(counterId)
                const maximum = look.maximum
                const maximumCounter = maximum.type === 'amount' ? undefined : countersById.get(maximum.counterId)
                const of = counter === undefined ? undefined
                    : maximum.type === 'amount' ? savedAmount(maximum.amount, counter)
                        : maximumCounter === undefined ? undefined : { counter: maximumCounter.name }

                const onCharacter = look.characterId === undefined ? undefined
                    : cardName(project.characters, { characterId: look.characterId, ...(look.letter === undefined ? {} : { letter: look.letter }) })

                if (counter === undefined || of === undefined || (look.characterId !== undefined && onCharacter === undefined)) {
                    return []
                }
                return [{
                    counter: counter.name,
                    of,
                    place: look.place,
                    ...(look.color === null ? {} : { color: look.color }),
                    ...(look.numbers ? { numbers: true as const } : {}),
                    ...(look.label === null ? {} : { label: look.label }),
                    ...(onCharacter === undefined ? {} : { on: onCharacter }),
                    ...(look.onParty === true ? { onParty: true as const } : {}),
                }]
            }) }),
        },
        choices: state.choices.flatMap(record => {
            const choice = choicesById.get(record.choiceId)
            const option = choice?.options.find(candidate => candidate.id === record.optionId)

            return choice === undefined || option === undefined ? [] : [{
                ...record,
                decision: decisionsById.get(choice.decisionId)?.name ?? '',
                option: option.text,
            }]
        }),
    }
}

/**
 * A state as it was, apart from the lasting decisions and counters, which hold what the profile keeps
 * now: playing from a point of the map neither takes back what was won since nor gives back what was
 * lost, `[counter lasting: Money]`.
 */
export function withLasting(story: PlayableStory, state: RuntimeState, lasting: LastingValues): RuntimeState {
    let decisions: Record<string, readonly string[]> = { ...state.decisions }
    let counters: Record<string, number> = { ...state.counters }

    for (const decision of story.project.decisions.filter(candidate => candidate.lasting === true)) {
        const values = Object.hasOwn(lasting.decisions, decision.id) ? lasting.decisions[decision.id] : undefined

        if (values === undefined) {
            decisions = withoutEntry(decisions, decision.id)
        } else {
            decisions[decision.id] = values
        }
    }

    for (const counter of story.project.counters.filter(candidate => candidate.lasting === true)) {
        const count = Object.hasOwn(lasting.counters, counter.id) ? lasting.counters[counter.id] : undefined

        if (count === undefined) {
            counters = withoutEntry(counters, counter.id)
        } else {
            counters[counter.id] = count
        }
    }
    return { ...state, decisions, counters }
}

/** The counters a save holds, by identifier: the project's, and the foe cards', `HP of Rat A`, by their names. */
function countersFromSave(project: ProjectDocument, save: SaveData): Record<string, number> {
    const counters: Record<string, number> = {}

    for (const [counterName, count] of Object.entries(save.counters ?? {})) {
        const counter = entryNamed(project.counters, counterName) ?? foeCounterFromSave(project, counterName)

        if (counter !== undefined) {
            counters[counter.id] = unitsFromSaved(count, counter)
        }
    }
    return counters
}

/** A foe card's counter a save names, `HP of Rat A`: never one named by a value, which a save does not keep. */
function foeCounterFromSave(project: ProjectDocument, name: string): Counter | undefined {
    const counterId = cardCounterNamed(project, name)

    return counterId === undefined ? undefined : cardCounterOf(project, counterId)
}

/** A card a save names as a decision's value, `Rat A`, picked on the cards: the value it stands for. */
function cardValueFromSave(project: ProjectDocument, name: string): string | undefined {
    const card = cardNamed(project.characters, name)

    return card === undefined ? undefined : cardValueId(card)
}

/**
 * Reads a save back through its names, or the names its values had when it was made (`formerNames`), ignoring those the
 * story does not have (anymore). A save
 * without a seed draws from `newSeed`.
 */
export function stateFromSave(story: PlayableStory, save: SaveData, newSeed: SeedSource): RuntimeState {
    const { project } = story
    const findNamed = <Entry extends { name: string; formerNames?: string[] }>(entries: readonly Entry[], name: string | null) =>
        name === null ? undefined : entryNamed(entries, name)

    const decisions: Record<string, string[]> = {}

    for (const [decisionName, valueNames] of Object.entries(save.decisions)) {
        const decision = findNamed(project.decisions, decisionName)
        const valueIds = valueNames
            .map(valueName => findNamed(decision?.values ?? [], valueName)?.id ?? cardValueFromSave(project, valueName))
            .filter(id => id !== undefined)

        if (decision !== undefined && valueIds.length > 0) {
            decisions[decision.id] = valueIds
        }
    }

    const counters = countersFromSave(project, save)

    const names: Record<string, string> = {}

    for (const [askedName, given] of Object.entries(save.names ?? {})) {
        const asked = findNamed(project.askedNames, askedName)

        if (asked !== undefined) {
            names[asked.id] = givenName(given)
        }
    }

    const characters: CharacterOnStage[] = save.stage.characters.flatMap(saved => {
        const character = findNamed(project.characters, saved.name)
        const expression = findNamed(character?.expressions ?? [], saved.expression)

        return character === undefined || expression === undefined
            ? []
            : [{
                characterId: character.id,
                expressionId: expression.id,
                x: saved.x,
                facing: saved.facing,
                depth: saved.depth ?? 'middle',
                entrance: { ...project.stageDefaults.enter, wait: false },
                moveDurationMs: 0,
            }]
    })

    return {
        page: save.page,
        decisions: decisions satisfies DecisionState,
        counters: counters satisfies CounterState,
        names: names satisfies NameState,
        ...(save.lists === undefined ? {} : {
            lists: Object.fromEntries(Object.entries(save.lists).flatMap(([listName, items]) => {
                const list = findNamed(listsOf(project), listName)

                return list === undefined ? [] : [[list.id, items] as const]
            })),
        }),
        ...(save.dungeons === undefined ? {} : { dungeons: dungeonStatesFromSave(project, save.dungeons) }),
        seed: save.seed ?? newSeed(),
        stage: {
            ...EMPTY_STAGE,
            backgroundId: findNamed(project.backgrounds, save.stage.background)?.id ?? null,
            musicId: findNamed(project.music, save.stage.music)?.id ?? null,
            characters,
            cover: save.stage.cover ?? null,
            tint: save.stage.tint ?? null,
            continuedText: save.stage.continued ?? null,
            place: save.stage.place ?? null,
            gameMode: save.stage.game ?? null,
            noGoingBack: save.stage.locked ?? null,
            textMode: save.stage.text ?? 'box',
            screenfulPageIds: save.stage.text === 'full' ? save.stage.screen ?? [] : [],
            ...characterLayersFromSave(project, save.stage),
            illustrationId: save.stage.illustration === undefined ? null : findNamed(project.illustrations, save.stage.illustration)?.id ?? null,
            gauges: (save.stage.gauges ?? []).flatMap((saved): GaugeOnStage[] => {
                const counter = findNamed(project.counters, saved.counter)
                const maximumCounter = typeof saved.of === 'number' ? undefined : findNamed(project.counters, saved.of.counter)

                if (counter === undefined || (typeof saved.of !== 'number' && maximumCounter === undefined)) {
                    return []
                }
                const maximum: StoredAskBound = typeof saved.of === 'number'
                    ? { type: 'amount', amount: unitsFromSaved(saved.of, counter) }
                    : { type: 'counter', counterId: required(maximumCounter).id }
                const onCharacter = saved.on === undefined ? undefined : cardNamed(project.characters, saved.on)

                if (saved.on !== undefined && onCharacter === undefined) {
                    return []
                }
                const look = {
                    maximum,
                    place: saved.place,
                    color: saved.color ?? null,
                    numbers: saved.numbers === true,
                    label: saved.label ?? null,
                    ...onCharacter,
                    ...(saved.onParty === true ? { onParty: true as const } : {}),
                }

                return [{ counterId: counter.id, look }]
            }),
        },
        choices: save.choices.map(({ choiceId, optionId }) => ({ choiceId, optionId })),
    }
}

/** The text shown where the save was made, its values in place, cut short. */
function excerptAt(story: PlayableStory, state: RuntimeState): string {
    const node = story.chapters.flatMap(chapter => flattenStoredNodes(chapter.nodes)).find(candidate => candidate.id === state.page?.nodeId)
    const written = node === undefined ? '' : textsShownBy(node).join(' / ')
    const text = withValues(written, valuesReader(story.project)(state))

    return text.length > EXCERPT_LENGTH ? `${text.slice(0, EXCERPT_LENGTH - 1)}…` : text
}
