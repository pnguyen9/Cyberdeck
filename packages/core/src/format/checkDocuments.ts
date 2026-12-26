import {
    isSupportedFormatVersion,
    type ChapterDocument,
    type Character,
    type DecisionValue,
    type DungeonEveryStep,
    type DungeonMark,
    type DungeonSounds,
    type ProjectDocument,
    type StoredCondition,
    type StoredDungeon,
    type VideoClip,
    WALK_FACINGS,
    GAUGE_PLACES,
    FOE_SIZES,
} from './storyFormat'
import { STYLE_PROPERTIES } from './textStyles'
import { GENDERS } from './grammaticalGender'
import { isRecord } from '../shared/jsonValues'
import { isOneOf } from '../shared/isOneOf'
import {
    array,
    boolean,
    byKey,
    byLanguage,
    duration,
    fail,
    finiteNumber,
    integer,
    languageCode,
    nullable,
    object,
    oneOf,
    percentage,
    record,
    string,
    withDecimals,
    withFlag,
    withOptional,
    type Check,
} from './documentChecks'
import { condition, node } from './storyNodeChecks'
import { animationKind, facing } from './stageCommandChecks'


/** Identifiers that become folder and file names once installed or backed up: nothing that could leave a folder. */
export function isPlainIdentifier(identifier: string): boolean {
    return /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(identifier)
}

/**
 * Properties this version draws. Those a newer version adds are dropped, and the text is shown
 * without them.
 */
const styleProperties: Check<(typeof STYLE_PROPERTIES)[number][]> = (value, path) =>
    array(string)(value, path).filter(property => isOneOf(STYLE_PROPERTIES, property))

const formatVersion: Check<string> = (value, path) =>
    isSupportedFormatVersion(string(value, path)) ? (value as string) : fail(path, 'a format version this player reads')

const withAssetId = object({ id: string, name: string, assetId: nullable(string) })

/** Fields added to projects after documents were first written: absent from those, they take these values. */
const LATER_PROJECT_FIELDS = {
    counters: [],
    askedNames: [],
    illustrations: [],
    videos: [],
    fonts: [],
    styles: [],
    sounds: [],
    sceneOrder: [],
    endings: [],
    memories: [],
    details: { description: '', credits: '', coverAssetId: null },
    css: '',
    chapterTitleCards: false,
    frames: { textBox: null, namePlate: null },
    shown: { always: [], afterAnEnding: [], endings: null },
    languages: [],
}

/** Far beyond any project's styles, and low enough that checking it stays quick. */
export const MAXIMUM_CSS_LENGTH = 200_000
/** Longer, the CSS is left out rather than the whole project or game refused: the story still plays, plainer. */
const css: Check<string> = (value, path) => string(value, path).length <= MAXIMUM_CSS_LENGTH ? value as string : ''

/** An entry a save names, with the names it had before when it was renamed: since 3.14. */
function withFormerNames<Shape extends object>(check: Check<Shape>): Check<Shape & { formerNames?: string[] }> {
    return withOptional('formerNames', array(string), check)
}

/** A grammatical gender, by language. */
const genders = byLanguage(oneOf(...GENDERS))

/** A decision's value, with the words players read for it and its grammatical gender, by language, when it has some. */
const decisionValue: Check<DecisionValue> = withFormerNames(withOptional('gender', genders, withOptional('shownAs', byLanguage(string), object({
    id: string,
    name: string,
}))))

const storedCondition: Check<StoredCondition> = (value, path) => condition(value, path, 0)

/** What a dungeon's letter stands for: each part kept only when the mark has it. */
const dungeonMark: Check<DungeonMark> = withFlag('alsoObserved', withFlag('showOnFloor', withFlag(
    'observed',
    withOptional('named', byLanguage(string), withOptional('line', byLanguage(string), withFlag(
        'onMap',
        withOptional(
            'sceneId',
            string,
            withFlag(
                'once',
                withOptional(
                    'condition',
                    storedCondition,
                    withOptional(
                        'door',
                        withOptional('lockedUntil', storedCondition, object({})),
                        withOptional(
                            'wayOutValueId',
                            string,
                            withOptional('showCharacterId', string, withOptional('showCondition', storedCondition, object({ letter: string }))),
                        ),
                    ),
                ),
            ),
        )
    ))),
)))

/** What each step does in a dungeon: its changes, then a scene or a line, and the condition they wait for. */
const everyStep: Check<DungeonEveryStep> = withOptional('sceneId', string, withOptional('line', byLanguage(string), withOptional(
    'condition',
    storedCondition,
    object({ changes: array((value, path) => node(value, path, 0)) }),
)))

/** A dungeon's own sounds, each kept only when given. */
const dungeonSounds: Check<DungeonSounds> = withOptional('step', string, withOptional('bump', string, withOptional('door', string, object({}))))

/**
 * A dungeon's map as drawn, row by row, its marks, the views drawn for it, the corner of its small map, its place names, its wall set and how far
 * the party sees.
 */
const dungeon: Check<StoredDungeon> = withOptional('named', byLanguage(string), withOptional(
    'everyStep',
    everyStep,
    withOptional('sounds', dungeonSounds, withOptional(
        'mapCorner',
        oneOf(...GAUGE_PLACES),
        withOptional(
            'views',
            array(object({ square: string, facing: oneOf(...WALK_FACINGS), backgroundId: string })),
            withOptional(
                'wallSetId',
                string,
                withOptional(
                    'sight',
                    integer,
                    withOptional('sightFrom', string, object({ id: string, name: string, decisionId: string, rows: array(string), marks: array(dungeonMark) })),
                ),
            ),
        ),
    ))
))

/** A foe's sprite size, `drawn twice as large`, within `FOE_SIZES`. */
const foeSize: Check<number> = (value, path) =>
    finiteNumber(value, path) >= FOE_SIZES.least && (value as number) <= FOE_SIZES.most ? (value as number) : fail(path, 'a foe\'s size')

/** `[stats: Rat has HP 12, Speed 4, drawn twice as large]`: a character's stats, each a counter's name, number and decimals, and its sprites' size. */
const foeStats = withOptional('size', foeSize, object({ characterId: string, stats: array(withDecimals(object({ name: string, initial: integer }))) }))

export const checkProjectDocument: Check<ProjectDocument> = (value, path) => {
    const project = checkProjectFields(
        isRecord(value) ? { ...LATER_PROJECT_FIELDS, ...value } : value,
        path,
    )

    // Lists, since 3.0, dungeons, since 3.13, and foes' stats, since 3.14: kept only by projects that have some.
    return withOptional(
        'characterFraming',
        oneOf('fullBody', 'upperBody'),
        withOptional(
            'lists',
            array(withFormerNames(object({ id: string, name: string, initial: array(string) }))),
            withOptional('dungeons', array(dungeon), withOptional('foeStats', array(foeStats), () => project)),
        ),
    )(value, path)
}

const checkProjectFields: Check<ProjectDocument> = object({
    formatVersion,
    id: string,
    name: string,
    locale: string,
    languages: array(languageCode),
    chapterOrder: array(string),
    sceneOrder: array(string),
    decisions: array(
        withFormerNames(withFlag(
            'lasting',
            withFlag('implicit', object({ id: string, name: string, multiple: boolean, values: array(decisionValue) })),
        )),
    ),
    counters: array(
        withFormerNames(withOptional(
            'clock',
            oneOf('hour', 'weekday', 'timeAway', 'now'),
            withDecimals(withFlag('lasting', withFlag('implicit', object({ id: string, name: string, initial: integer })))),
        )),
    ),
    askedNames: array(withFormerNames(object({ id: string, name: string, defaultName: string }))),
    endings: array((ending, endingPath) => {
        const checked = object({ id: string, name: string })(ending, endingPath)
        const translations = record(ending, endingPath).translations

        return translations === undefined
            ? checked
            : { ...checked, translations: byLanguage(string)(translations, `${endingPath}.translations`) }
    }),
    memories: array(object({ id: string, name: string })),
    styles: array(withFlag('implicit', object({ id: string, name: string, properties: styleProperties }))),
    characters: array((value, path) => {
        const checkCharacter = object({ id: string, name: string, expressions: array(withAssetId), drawnFacing: nullable(facing) })
        const character: Character = checkCharacter(value, path)
        const { nameColor: color, picturesFrom, framing, named, gender } = record(value, path)
        const isColor = typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)
        const colored = color === undefined
            ? character
            : { ...character, nameColor: isColor ? color : fail(`${path}.nameColor`, 'a colour, #rrggbb') }
        const lending = picturesFrom === undefined ? colored : { ...colored, picturesFrom: string(picturesFrom, `${path}.picturesFrom`) }

        const framed = framing === undefined ? lending : { ...lending, framing: oneOf('fullBody', 'upperBody')(framing, `${path}.framing`) }

        const worded = named === undefined ? framed : { ...framed, named: byLanguage(string)(named, `${path}.named`) }

        return gender === undefined ? worded : { ...worded, gender: genders(gender, `${path}.gender`) }
    }),
    backgrounds: array(withAssetId),
    music: array(withAssetId),
    sounds: array(withAssetId),
    illustrations: array(withAssetId),
    videos: array((value, path) => {
        const video: VideoClip = withAssetId(value, path)
        const captions = record(value, path).captionsAssetId

        return captions === undefined ? video : { ...video, captionsAssetId: string(captions, `${path}.captionsAssetId`) }
    }),
    fonts: array(
        object({
            id: string,
            name: string,
            assetId: nullable(string),
            widthScale: (value, path) =>
                finiteNumber(value, path) > 0 && (value as number) <= 4 ? (value as number) : fail(path, 'a width scale'),
        }),
    ),
    assets: array(object({ id: string, fileName: string, mediaType: string, byteSize: finiteNumber })),
    positions: array(object({ id: string, name: string, x: percentage })),
    stageDefaults: object({
        enter: object({ kind: animationKind, durationMs: duration }),
        exit: object({ kind: animationKind, durationMs: duration }),
        move: object({ durationMs: duration }),
    }),
    details: withOptional(
        'inLanguages',
        byLanguage(withOptional('name', string, withOptional('description', string, object({})))),
        object({ description: string, credits: string, coverAssetId: nullable(string) }),
    ),
    css,
    chapterTitleCards: boolean,
    frames: object({ textBox: nullable(string), namePlate: nullable(string) }),
    // Counters shown while not zero, since 3.7: kept only by projects that have some.
    shown: withOptional('names', byKey(byLanguage(string)), withOptional(
        'whileNotZero',
        array(string),
        object({ always: array(string), afterAnEnding: array(string), endings: nullable(oneOf('always', 'afterAnEnding')) }),
    )),
    createdAt: string,
    updatedAt: string,
})

export const checkChapterDocument: Check<ChapterDocument> = (value, path) => {
    const fields = record(value, path)
    const nodes = Array.isArray(fields.nodes) ? fields.nodes : fail(`${path}.nodes`, 'a list')
    const chapter: ChapterDocument = {
        formatVersion: formatVersion(fields.formatVersion, `${path}.formatVersion`),
        id: string(fields.id, `${path}.id`),
        title: nullable(string)(fields.title, `${path}.title`),
        nodes: nodes.map((inner, index) => node(inner, `${path}.nodes[${String(index)}]`, 0)),
        createdAt: string(fields.createdAt, `${path}.createdAt`),
        updatedAt: string(fields.updatedAt, `${path}.updatedAt`),
    }

    if (fields.condition !== undefined) {
        chapter.condition = condition(fields.condition, `${path}.condition`, 0)
    }
    const importedFrom = object({ fileName: nullable(string), importedAt: string })

    // Kept in project backups. Game archives leave it out.
    if (fields.importedFrom !== undefined) {
        chapter.importedFrom = importedFrom(fields.importedFrom, `${path}.importedFrom`)
    }

    if (fields.translations !== undefined) {
        chapter.translations = byLanguage((translation, translationPath) => {
            const translationFields = record(translation, translationPath)
            const translatedNodes = Array.isArray(translationFields.nodes) ? translationFields.nodes : fail(`${translationPath}.nodes`, 'a list')

            return {
                title: nullable(string)(translationFields.title, `${translationPath}.title`),
                nodes: translatedNodes.map((inner, index) => node(inner, `${translationPath}.nodes[${String(index)}]`, 0)),
                ...(translationFields.importedFrom === undefined
                    ? {}
                    : { importedFrom: importedFrom(translationFields.importedFrom, `${translationPath}.importedFrom`) }),
            }
        })(fields.translations, `${path}.translations`)
    }

    if (fields.hollow === true) {
        chapter.hollow = true
    }
    return chapter
}
