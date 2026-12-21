import { GAUGE_COLORS, GAUGE_PLACES } from '../format/storyFormat'
import { isStageLock, PAGES_PER_SCREENFUL } from '../runtime/stageState'
import { isRecord, isString } from '../shared/jsonValues'
import { isOneOf } from '../shared/isOneOf'
import type { SaveData } from './saveData'
import { isSavedDungeons } from './savedDungeons'
import { isSavedCharacterLayers } from './savedCharacterLayers'

/** Far beyond the small picture a player draws. A save that would carry anything bigger is refused. */
const MAXIMUM_PICTURE_LENGTH = 200_000
/** Far more bars than a stage shows: a save holding more is refused. */
const MAXIMUM_SAVED_GAUGES = 100
const MAXIMUM_LIST_ITEMS = 10_000
const MAXIMUM_COUNTER = 1e15
const LANGUAGE_TAG = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8}){0,3}$/

/**
 * Checks that a value read from storage or from a file is a save, field by field. Anything else
 * gives null: save files travel between players and are never trusted.
 */
export function parseSave(value: unknown): SaveData | null {
    const isValid = isRecord(value) && value.saveFormat === 1
        && isSaveHeading(value)
        && isSavedPage(value.page)
        && isSavedValues(value)
        && isSavedResumption(value)
        && isSavedStage(value.stage)
        && isListOf(value.choices, isSavedChoice)

    return isValid ? value as unknown as SaveData : null
}

/** What the list of saves shows: the game, when, the chapter and the text where the save was made. */
function isSaveHeading(save: Record<string, unknown>): boolean {
    const { game } = save

    return isRecord(game) && isString(game.id) && isString(game.name)
        && isString(save.savedAt)
        && (save.chapter === null || isString(save.chapter))
        && isString(save.excerpt)
}

/** The page or choice shown, null at the end of the story. */
function isSavedPage(page: unknown): boolean {
    return page === null || (isRecord(page) && isString(page.chapterId) && isString(page.nodeId)
        && (page.playedFrom === undefined || isListOf(page.playedFrom, isString)))
}

/** The decisions, counters, names, lists and dungeons, by name, and where the draws stand. */
function isSavedValues(save: Record<string, unknown>): boolean {
    return isRecord(save.decisions) && Object.values(save.decisions).every(values => isListOf(values, isString))
        && isAbsentOr(save.counters, counters => isRecord(counters) && Object.values(counters).every(isSavedCount))
        && isAbsentOr(save.names, names => isRecord(names) && Object.values(names).every(isString))
        && isAbsentOr(save.lists, lists => isRecord(lists)
            && Object.values(lists).every(items => Array.isArray(items) && items.length <= MAXIMUM_LIST_ITEMS && items.every(isString)))
        && isAbsentOr(save.seed, seed => Number.isSafeInteger(seed) && (seed as number) >= 0)
        && isAbsentOr(save.dungeons, isSavedDungeons)
}

function isSavedCount(count: unknown): boolean {
    return typeof count === 'number' && Number.isFinite(count) && Math.abs(count) < MAXIMUM_COUNTER
}

/** How the game resumes: the option that led to a point of the map, the language, and the picture of the list of saves. */
function isSavedResumption(save: Record<string, unknown>): boolean {
    return isAbsentOr(save.arrivedBy, arrivedBy => isRecord(arrivedBy) && isString(arrivedBy.pointKey) && isString(arrivedBy.optionId))
        && isAbsentOr(save.language, language => isString(language) && LANGUAGE_TAG.test(language))
        && isAbsentOr(save.picture, picture => isString(picture)
            && picture.length <= MAXIMUM_PICTURE_LENGTH && picture.startsWith('data:image/jpeg;base64,'))
}

function isSavedStage(stage: unknown): boolean {
    return isRecord(stage)
        && (stage.background === null || isString(stage.background))
        && (stage.music === null || isString(stage.music))
        && isAbsentOr(stage.cover, cover => cover === 'black' || cover === 'white')
        && isAbsentOr(stage.tint, tint => tint === 'sepia' || tint === 'night' || tint === 'grey')
        && isAbsentOr(stage.continued, isString)
        && isAbsentOr(stage.place, isString)
        && isAbsentOr(stage.game, isStageLock)
        && isAbsentOr(stage.locked, isStageLock)
        && isAbsentOr(stage.text, text => text === 'full')
        && isAbsentOr(stage.screen, screen => Array.isArray(screen) && screen.length <= PAGES_PER_SCREENFUL && screen.every(isString))
        && isAbsentOr(stage.illustration, isString)
        && isAbsentOr(stage.gauges, gauges => Array.isArray(gauges) && gauges.length <= MAXIMUM_SAVED_GAUGES && gauges.every(isSavedGauge))
        && isListOf(stage.characters, isSavedCharacter)
        && isSavedCharacterLayers(stage)
}

function isSavedCharacter(character: unknown): boolean {
    return isRecord(character) && isString(character.name) && isString(character.expression) && isPercentage(character.x)
        && (character.facing === null || character.facing === 'left' || character.facing === 'right')
        && isAbsentOr(character.depth, depth => depth === 'near' || depth === 'far')
}

function isSavedGauge(gauge: unknown): boolean {
    return isRecord(gauge) && isString(gauge.counter)
        && ((typeof gauge.of === 'number' && Number.isFinite(gauge.of)) || (isRecord(gauge.of) && isString(gauge.of.counter)))
        && isOneOf(GAUGE_PLACES, gauge.place)
        && isAbsentOr(gauge.color, color => isOneOf(GAUGE_COLORS, color))
        && isAbsentOr(gauge.numbers, numbers => numbers === true)
        && isAbsentOr(gauge.label, isString)
        && isAbsentOr(gauge.on, isString)
        && isAbsentOr(gauge.onParty, onParty => onParty === true)
}

function isSavedChoice(choice: unknown): boolean {
    return isRecord(choice) && isString(choice.choiceId) && isString(choice.optionId) && isString(choice.decision) && isString(choice.option)
}

/** An optional field: left out, or valid. */
function isAbsentOr(field: unknown, isValid: (present: unknown) => boolean): boolean {
    return field === undefined || isValid(field)
}

function isListOf(value: unknown, isItem: (item: unknown) => boolean): boolean {
    return Array.isArray(value) && value.every(isItem)
}

function isPercentage(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
}
