import { checkAuthorCss, styleClassName } from '../format/authorCss'
import { LARGE_WIDTH_SCALE } from '../format/textStyles'
import { checkReferences } from '../importer/checkReferences'
import type { KnownNames } from '../importer/knownNames'
import { possibleValues } from '../format/textValues'
import { firstLanguageOf, languagesOf } from '../format/languages'
import { homeOf, indexNames, placeDescriber } from './nameIndex'
import type { StoryWords } from '../storyboard/storyWords'
import { normalizeName } from '../format/names'
import { importText } from '../importer/importText'
import type { ImportProblem, ImportResult } from '../importer/importTypes'
import type { PageLayout } from '../pagination/paginate'
import { storeImport, type StoredImport } from '../storing/storeImport'
import {
    flattenStoredNodes,
    FORMAT_VERSION,
    shownWhileNotZero,
    withShown,
    type ChapterDocument,
    type DefinitionKind,
    type EndingsShownWhen,
    type Environment,
    type Facing,
    type Framing,
    type GameDetails,
    type ProjectDocument,
    type ShownWhen,
    type StoredCondition,
} from '../format/storyFormat'
import { required } from '../required'
import { omit } from '../omit'

/**
 * Changes an author makes to a project in Cyberdeck. Each returns new documents, with `updatedAt`
 * set on what changed. Storing them is the caller's business.
 */

export interface ImportPreview {
    result: ImportResult
    /** Import and reference problems together, by line. */
    problems: ImportProblem[]
    hasErrors: boolean
    /** The project's scenes, which plays may name and the import's scenes replace. */
    knownScenes: { name: string; id: string }[]
    /** The language of the text: what it says on its first line, else the one it was imported in. */
    language: string
}

/**
 * Where imported text goes: new chapters, the end of a chapter already in the project, or in place
 * of a chapter, edited outside Cyberdeck after a text export for instance.
 */
export type ImportTarget =
  | { type: 'newChapters' }
  | { type: 'endOfChapter'; chapterId: string }
  | { type: 'replaceChapter'; chapterId: string }

export interface AppliedImport {
    project: ProjectDocument
    /** The chapters created, extended or replaced, and the scenes written: to be stored. */
    chapters: ChapterDocument[]
    created: StoredImport['created']
}

/** How much wider each style of the project draws text, by class: its `large` property, and its CSS. */
export function styleWidthScales(project: ProjectDocument): Map<string, number> {
    const checked = checkAuthorCss(project.css)
    const scales = new Map(checked.widthScales)

    // A class drawn in one of the project's fonts is as much wider as that font is.
    for (const [className, family] of checked.fontFamilies) {
        const font = project.fonts.find(candidate => normalizeName(candidate.name) === normalizeName(family))

        if (font !== undefined) {
            scales.set(className, (scales.get(className) ?? 1) * font.widthScale)
        }
    }

    for (const style of project.styles) {
        const className = styleClassName(style.name)

        scales.set(className, Math.max(scales.get(className) ?? 1, style.properties.includes('large') ? LARGE_WIDTH_SCALE : 1))
    }
    return scales
}

/**
 * Whether every decision, value, counter and style a chapter refers to is still in the project: an older
 * version of a chapter, kept for undoing, may use one removed since.
 */
export function refersOnlyToKnownDefinitions(chapter: ChapterDocument, project: ProjectDocument): boolean {
    const valueIds = new Map(project.decisions.map(decision => [decision.id, new Set(decision.values.map(value => value.id))]))
    const counterIds = new Set(project.counters.map(counter => counter.id))
    const styleIds = new Set(project.styles.map(style => style.id))
    const knowsValue = (decisionId: string, valueId: string | null) => valueIds.get(decisionId)?.has(valueId ?? '') ?? false
    const knowsCondition = (condition: StoredCondition | null | undefined): boolean => {
        if (condition === null || condition === undefined) {
            return true
        }
        return condition.type === 'is' ? knowsValue(condition.decisionId, condition.valueId)
            : condition.type === 'counter' ? counterIds.has(condition.counterId)
                : condition.type === 'and' || condition.type === 'or' ? condition.conditions.every(knowsCondition)
                    : true
    }

    return knowsCondition(chapter.condition) && flattenStoredNodes(chapter.nodes).every(node => {
        switch (node.type) {
            case 'choice':
                return node.options.every(option => knowsValue(node.decisionId, option.valueId) && knowsCondition(option.condition))
            case 'set':
                return knowsValue(node.decisionId, node.valueId)
            case 'unset':
                return valueIds.has(node.decisionId) && (node.valueId === null || knowsValue(node.decisionId, node.valueId))
            case 'count':
                return counterIds.has(node.counterId)
            case 'copy':
                return valueIds.has(node.decisionId) && valueIds.has(node.fromDecisionId)
            case 'list':
            case 'take':
            case 'grid':
                return (project.lists ?? []).some(list => list.id === node.listId)
            case 'draw':
                return valueIds.has(node.decisionId) && (node.notInDecisionId === null || valueIds.has(node.notInDecisionId))
            case 'gauge':
                return (
                    (node.counterId === null || counterIds.has(node.counterId))
          && (node.shown?.maximum.type !== 'counter' || counterIds.has(node.shown.maximum.counterId))
                )
            case 'askNumber':
                return (
                    counterIds.has(node.counterId)
          && [node.minimum, node.maximum].every(bound => bound?.type !== 'counter' || counterIds.has(bound.counterId))
                )
            case 'condition':
                return node.branches.every(branch => knowsCondition(branch.condition))
            case 'definition':
                return node.kind === 'decision'
                    ? valueIds.has(node.definedId)
                    : node.kind === 'counter'
                        ? counterIds.has(node.definedId)
                        : styleIds.has(node.definedId)
            case 'page':
                return (node.styles ?? []).every(span => styleIds.has(span.styleId))
            default:
                return true
        }
    })
}

/** What an edit or an import writes over: a whole chapter, or a node of it with all it holds. */
export interface ReplacedPart {
    documentId: string
    nodeId?: string
}

/**
 * Where the project's names live: all of its documents, the words that name their places in the
 * editor's language, and the part that `replacing` writes over.
 */
export interface NamePlaces {
    documents: readonly ChapterDocument[]
    words: StoryWords
    replacing?: ReplacedPart
}

/**
 * The project's names as an import may use them. Given the places:
 * - each decision, counter and style says where it is declared. It says nothing when it is declared
 *   in the project's definitions or in the part replaced, where a new declaration may take its place;
 * - each decision says which of its values are used elsewhere, which a new declaration must keep.
 */
export function knownNamesFor(project: ProjectDocument, places?: NamePlaces): KnownNames {
    const endings = project.endings.map(ending => ending.name)
    const memories = project.memories.map(memory => memory.name)

    if (places === undefined) {
        return {
            decisions: project.decisions.map(decision => ({
                name: decision.name,
                values: decision.values.map(value => value.name),
                declaredIn: '',
            })),
            counters: project.counters.map(counter => ({
                name: counter.name,
                declaredIn: '',
                ...(counter.decimals === undefined ? {} : { decimals: counter.decimals }),
                ...(counter.clock === undefined ? {} : { clock: true }),
            })),
            askedNames: project.askedNames.map(asked => asked.name),
            lists: (project.lists ?? []).map(list => list.name),
            endings,
            memories,
            styles: project.styles.map(style => style.name),
        }
    }
    const { documents, words, replacing } = places
    const replacedDocument = documents.find(document => document.id === replacing?.documentId)
    const replacedNodes = replacing?.nodeId === undefined || replacedDocument === undefined
        ? null
        : flattenStoredNodes(flattenStoredNodes(replacedDocument.nodes).filter(node => node.id === replacing.nodeId))
    const replacedNodeIds = replacedNodes === null ? null : new Set(replacedNodes.map(node => node.id))
    const isReplaced = (documentId: string, nodeId: string | null) => documentId === replacing?.documentId
    && (replacedNodeIds === null || (nodeId !== null && replacedNodeIds.has(nodeId)))
    const placeOf = placeDescriber(documents, project, words)
    const index = indexNames(project, documents)
    const namesByKey = new Map(index.map(name => [`${name.kind}:${name.id}`, name]))
    const declaredIn = (kind: DefinitionKind, id: string): string | null => {
        const name = namesByKey.get(`${kind}:${id}`)
        const home = name === undefined ? null : homeOf(name, project)

        return home?.type === 'chapter' && !isReplaced(home.documentId, home.nodeId) ? placeOf(home.documentId, home.nodeId) : null
    }

    return {
        decisions: project.decisions.map(decision => {
            const uses = namesByKey.get(`decision:${decision.id}`)?.uses ?? []
            const usedValueIds = new Set(
                uses
                    .filter(entry => entry.role !== 'declared' && entry.valueId !== undefined && !isReplaced(entry.documentId, entry.nodeId))
                    .map(entry => entry.valueId),
            )

            return {
                name: decision.name,
                values: decision.values.map(value => value.name),
                declaredIn: declaredIn('decision', decision.id),
                ...(decision.implicit === true ? { implicit: true } : {}),
                usedValues: decision.values.filter(value => usedValueIds.has(value.id)).map(value => value.name),
            }
        }),
        counters: project.counters.map(counter => ({
            name: counter.name,
            declaredIn: declaredIn('counter', counter.id),
            ...(counter.implicit === true ? { implicit: true } : {}),
            ...(counter.decimals === undefined ? {} : { decimals: counter.decimals }),
            ...(counter.clock === undefined ? {} : { clock: true }),
        })),
        askedNames: project.askedNames.map(asked => asked.name),
        lists: (project.lists ?? []).map(list => list.name),
        endings,
        memories,
        styles: project.styles.map(style => ({
            name: style.name,
            declaredIn: declaredIn('style', style.id),
            ...(style.implicit === true ? { implicit: true } : {}),
        })),
    }
}

/**
 * Imports text against what the project already has: its characters, positions, decisions,
 * endings, memories and scenes are known names. `scenes` are the documents of the project's scenes.
 * `places` hold all of the project's documents. They tell where each definition lives and what is
 * still used, apart from the part that `replacing` writes over.
 */
export function previewImport(
    text: string,
    project: ProjectDocument,
    layout: PageLayout,
    options: {
        isInsideLoop?: boolean
        scenes?: readonly ChapterDocument[]
        places?: NamePlaces
        /** Worked out once by `knownNamesFor` for many previews of the same place, rather than on every key typed. */
        knownNames?: KnownNames
        /**
         * The language the text is imported in, unless the text says its own. By default, the story's
         * first language.
         */
        language?: string
    } = {},
): ImportPreview {
    const scenes = (options.scenes ?? []).filter(scene => project.sceneOrder.includes(scene.id))
    const result = importText(text, {
        ...(options.isInsideLoop === undefined ? {} : { isInsideLoop: options.isInsideLoop }),
        styleWidthScales: styleWidthScales(project),
        possibleValues: possibleValues(project),
        layout,
        locale: options.language ?? firstLanguageOf(project),
        knownCharacterNames: project.characters.map(character => character.name),
        knownPositionNames: project.positions.map(position => position.name),
    })
    const problems = [
        ...result.problems,
        ...checkReferences(result, {
            ...(options.knownNames ?? knownNamesFor(project, options.places)),
            styleClasses: checkAuthorCss(project.css).classes,
            scenes: scenes.map(scene => ({ name: scene.title ?? '', plays: playedSceneNames(scene, scenes) })),
        }),
    ].sort((first, second) => first.line - second.line)

    return {
        result,
        problems,
        hasErrors: problems.some(problem => problem.severity === 'error'),
        knownScenes: scenes.map(scene => ({ name: scene.title ?? '', id: scene.id })),
        language: result.language ?? options.language ?? firstLanguageOf(project),
    }
}

export function applyImport(
    preview: ImportPreview,
    project: ProjectDocument,
    chapters: readonly ChapterDocument[],
    target: ImportTarget,
    source: { fileName: string | null },
    environment: Environment,
): AppliedImport {
    if (preview.hasErrors) {
        throw new Error('The text has errors: fix them before importing')
    }
    const now = environment.now()
    // A story with nothing yet takes the language of its first text. A text in a language the story
    // was not written in yet adds that language.
    const isEmpty = project.chapterOrder.length === 0 && project.sceneOrder.length === 0
    const languages = languagesOf(project)
    const inLanguage = isEmpty ? { ...project, locale: preview.language, languages: [preview.language], updatedAt: now }
        : languages.includes(preview.language) ? project : { ...project, languages: [...languages, preview.language], updatedAt: now }
    const sourceInLanguage = { ...source, language: preview.language }

    if (target.type === 'replaceChapter') {
        return withLanguage(replaceChapter(preview, inLanguage, chapters, target.chapterId, sourceInLanguage, environment), preview.language)
    }
    const stored = storeImport(preview.result, inLanguage, sourceInLanguage, environment, preview.knownScenes)

    if (target.type === 'newChapters') {
        // A whole story in another language than the first lays its chapters over the story's, by their
        // place. Other new chapters first fill the places the language has no text for yet, then take
        // new places.
        const isWholeTranslation = preview.result.kind === 'story' && preview.language !== firstLanguageOf(inLanguage)
        const placeIds = isWholeTranslation
            ? project.chapterOrder
            : project.chapterOrder.filter(chapterId => chapters.find(chapter => chapter.id === chapterId)?.hollow === true)
        const filled = stored.chapters.slice(0, placeIds.length).map((chapter, index) => {
            const place = required(chapters.find(candidate => candidate.id === placeIds[index]))

            return {
                ...chapter,
                id: place.id,
                createdAt: place.createdAt,
                ...(place.condition === undefined ? {} : { condition: place.condition }),
            }
        })
        const added = stored.chapters.slice(placeIds.length)
        const addedIds = new Set(added.map(chapter => chapter.id))
        const storedIds = new Set(stored.chapters.map(chapter => chapter.id))
        const chapterOrder = stored.project.chapterOrder.filter(chapterId => !storedIds.has(chapterId) || addedIds.has(chapterId))

        return withLanguage(
            {
                project: { ...stored.project, chapterOrder, updatedAt: now },
                chapters: [...filled, ...added, ...stored.scenes],
                created: stored.created,
            },
            preview.language,
        )
    }
    const chapter = chapters.find(candidate => candidate.id === target.chapterId)

    if (chapter === undefined) {
        throw new Error(`No chapter ${target.chapterId} in the project`)
    }
    const newChapterIds = new Set(stored.chapters.map(storedChapter => storedChapter.id))
    const extended = omit(chapter as ChapterDocument & { language?: string }, 'hollow', 'language')

    return withLanguage(
        {
            project: {
                ...stored.project,
                chapterOrder: stored.project.chapterOrder.filter(chapterId => !newChapterIds.has(chapterId)),
                updatedAt: now,
            },
            chapters: [
                { ...extended, nodes: [...chapter.nodes, ...stored.chapters.flatMap(storedChapter => storedChapter.nodes)], updatedAt: now },
                ...stored.scenes,
            ],
            created: stored.created,
        },
        preview.language,
    )
}

/**
 * The chapters an import gives back. In the story's first language, they are documents as stored.
 * In another language, they are views in that language, which the caller puts in their documents'
 * translations (`withTextOf`).
 */
function withLanguage(applied: AppliedImport, language: string): AppliedImport {
    return language === languagesOf(applied.project)[0]
        ? applied
        : { ...applied, chapters: applied.chapters.map(chapter => ({ ...chapter, language }) as ChapterDocument) }
}

/** The imported chapter takes the place and identifier of the replaced one, so that saves inside it resume at its start. */
function replaceChapter(
    preview: ImportPreview,
    project: ProjectDocument,
    chapters: readonly ChapterDocument[],
    chapterId: string,
    source: { fileName: string | null },
    environment: Environment,
): AppliedImport {
    const now = environment.now()
    const replaced = chapters.find(chapter => chapter.id === chapterId)

    if (replaced === undefined) {
        throw new Error(`No chapter ${chapterId} in the project`)
    }
    const stored = storeImport(preview.result, project, source, environment, preview.knownScenes)
    const [first, ...more] = stored.chapters

    if (first === undefined) {
        throw new Error('The text holds no chapter')
    }
    const imported = [{ ...first, id: chapterId, createdAt: replaced.createdAt }, ...more]

    return {
        project: {
            ...stored.project,
            chapterOrder: project.chapterOrder.flatMap(candidate => candidate === chapterId ? imported.map(chapter => chapter.id) : [candidate]),
            updatedAt: now,
        },
        chapters: [...imported, ...stored.scenes],
        created: stored.created,
    }
}

/** Names of the scenes a scene plays, for finding scenes that would play themselves. */
function playedSceneNames(scene: ChapterDocument, scenes: readonly ChapterDocument[]): string[] {
    return flattenStoredNodes(scene.nodes).flatMap(node => node.type === 'play'
        ? [scenes.find(candidate => candidate.id === node.sceneId)?.title ?? '']
        : [])
}

/**
 * A chapter or a scene with no page yet, for a story begun in Cyberdeck and not imported, its pages
 * written in the storyboard. A chapter goes at the end of the story. A scene's name must be its own.
 */
export function addEmptyDocument(
    project: ProjectDocument,
    kind: 'chapter' | 'scene',
    title: string,
    environment: Environment,
): { project: ProjectDocument; document: ChapterDocument } {
    const now = environment.now()
    const document: ChapterDocument = {
        formatVersion: FORMAT_VERSION,
        id: environment.createId(),
        title: title.trim() === '' ? null : title.trim(),
        nodes: [],
        createdAt: now,
        updatedAt: now,
    }

    return {
        project: kind === 'chapter'
            ? { ...project, chapterOrder: [...project.chapterOrder, document.id], updatedAt: now }
            : { ...project, sceneOrder: [...project.sceneOrder, document.id], updatedAt: now },
        document,
    }
}

/** Removes a chapter, or a scene. */
export function removeChapter(project: ProjectDocument, chapterId: string, now: string): ProjectDocument {
    return {
        ...project,
        chapterOrder: project.chapterOrder.filter(candidate => candidate !== chapterId),
        sceneOrder: project.sceneOrder.filter(candidate => candidate !== chapterId),
        updatedAt: now,
    }
}

/** Every `[play]` of a scene, in the chapters and scenes given, the scene itself included: where it is played from. */
export function playNodesOf(chapters: readonly ChapterDocument[], sceneId: string): { chapter: ChapterDocument; nodeId: string }[] {
    return chapters.flatMap(chapter => flattenStoredNodes(chapter.nodes)
        .filter(node => node.type === 'play' && node.sceneId === sceneId)
        .map(node => ({ chapter, nodeId: node.id })))
}

/** Chapters and scenes playing a scene: they would play nothing if it were removed. */
export function playsOf(chapters: readonly ChapterDocument[], sceneId: string): ChapterDocument[] {
    const playing = new Set(playNodesOf(chapters, sceneId).map(play => play.chapter))

    return chapters.filter(chapter => chapter.id !== sceneId && playing.has(chapter))
}

export function moveChapter(project: ProjectDocument, chapterId: string, toIndex: number, now: string): ProjectDocument {
    const others = project.chapterOrder.filter(candidate => candidate !== chapterId)

    if (others.length === project.chapterOrder.length) {
        return project
    }
    const index = Math.max(0, Math.min(toIndex, others.length))

    return { ...project, chapterOrder: [...others.slice(0, index), chapterId, ...others.slice(index)], updatedAt: now }
}

export function renameChapter(chapter: ChapterDocument, title: string, now: string): ChapterDocument {
    const trimmedTitle = title.trim()

    return { ...chapter, title: trimmedTitle === '' ? null : trimmedTitle, updatedAt: now }
}

/**
 * The condition a chapter is played under, read from what `[only if: …]` would say and checked as an
 * import checks it. `undefined` for an empty text, which means a chapter always played.
 */
export function previewChapterCondition(
    text: string,
    project: ProjectDocument,
    layout: PageLayout,
    places: Omit<NamePlaces, 'replacing'>,
    environment: Environment,
): { condition: StoredCondition | undefined; problems: ImportProblem[] } {
    if (text.trim() === '') {
        return { condition: undefined, problems: [] }
    }
    // Written alone on a line, a bracket would end the tag: the condition is read as it would be there.
    const preview = previewImport(`#\n[only if: ${text.replace(/[[\]\n]/g, ' ')}]`, project, layout, { scenes: places.documents, places })
    const problems = preview.problems.filter(problem => problem.severity === 'error')

    if (problems.length > 0) {
        return { condition: undefined, problems }
    }
    const stored = storeImport(preview.result, project, { fileName: null }, environment, preview.knownScenes)

    return { condition: stored.chapters[0]?.condition, problems: [] }
}

/** The chapter played only under this condition, or always for `undefined`. */
export function withChapterCondition(chapter: ChapterDocument, condition: StoredCondition | undefined, now: string): ChapterDocument {
    const rest = omit(chapter, 'condition')

    return condition === undefined ? { ...rest, updatedAt: now } : { ...rest, condition, updatedAt: now }
}

export function renameProject(project: ProjectDocument, name: string, now: string): ProjectDocument {
    const trimmedName = name.trim()

    if (trimmedName === '') {
        throw new Error('A project needs a name')
    }
    return { ...project, name: trimmedName, updatedAt: now }
}

export function updateDetails(project: ProjectDocument, details: Partial<GameDetails>, now: string): ProjectDocument {
    return { ...project, details: { ...project.details, ...details }, updatedAt: now }
}

export function setDrawnFacing(project: ProjectDocument, characterId: string, drawnFacing: Facing | null, now: string): ProjectDocument {
    return {
        ...project,
        characters: project.characters.map(character => character.id === characterId ? { ...character, drawnFacing } : character),
        updatedAt: now,
    }
}

/**
 * Whether players see a decision or a counter in their journal: never (null), always, once an ending
 * is reached, or while a counter is not zero.
 */
export function setShown(project: ProjectDocument, id: string, when: ShownWhen | null, now: string): ProjectDocument {
    return { ...project, shown: withShown(project.shown, id, when), updatedAt: now }
}

/** When players see a decision or a counter in their journal, as a menu shows it. */
export function shownWhen(project: ProjectDocument, id: string): ShownWhen | null {
    return project.shown.always.includes(id) ? 'always'
        : project.shown.afterAnEnding.includes(id) ? 'afterAnEnding'
            : shownWhileNotZero(project.shown).includes(id) ? 'whileNotZero' : null
}

/** Whether players see the endings they reached in their journal: never (null), always, or once they reached one. */
export function setShownEndings(project: ProjectDocument, when: EndingsShownWhen | null, now: string): ProjectDocument {
    return { ...project, shown: { ...project.shown, endings: when }, updatedAt: now }
}

/** The colour of a character's name on their plate, `#rrggbb`, or null for the plate's own. */
export function setNameColor(project: ProjectDocument, characterId: string, nameColor: string | null, now: string): ProjectDocument {
    return {
        ...project,
        characters: project.characters.map(character => {
            if (character.id !== characterId) {
                return character
            }
            const rest = omit(character, 'nameColor')

            return nameColor === null ? rest : { ...rest, nameColor }
        }),
        updatedAt: now,
    }
}

/**
 * How a character's pictures are drawn, or null to draw them as the project does. With no character,
 * the project's own way.
 */
export function setFraming(project: ProjectDocument, characterId: string | null, framing: Framing | null, now: string): ProjectDocument {
    if (characterId === null) {
        const rest = omit(project, 'characterFraming')

        return { ...(framing === null || framing === 'fullBody' ? rest : { ...rest, characterFraming: framing }), updatedAt: now }
    }
    return {
        ...project,
        characters: project.characters.map(character => {
            if (character.id !== characterId) {
                return character
            }
            const rest = omit(character, 'framing')

            return framing === null ? rest : { ...rest, framing }
        }),
        updatedAt: now,
    }
}

/** Assets no entry uses any more, replaced by another file for instance: their files can be deleted. */
export function unusedAssetIds(project: ProjectDocument): string[] {
    const used = new Set<string | null>([
        project.details.coverAssetId,
        ...project.backgrounds.map(background => background.assetId),
        ...project.music.map(track => track.assetId),
        ...project.sounds.map(sound => sound.assetId),
        ...project.illustrations.map(illustration => illustration.assetId),
        ...project.videos.flatMap(video => [video.assetId, video.captionsAssetId ?? null]),
        ...project.fonts.map(font => font.assetId),
        project.frames.textBox,
        project.frames.namePlate,
        ...project.characters.flatMap(character => character.expressions.map(expression => expression.assetId)),
    ])

    return project.assets.filter(asset => !used.has(asset.id)).map(asset => asset.id)
}

export function withoutAssets(project: ProjectDocument, assetIds: readonly string[]): ProjectDocument {
    return assetIds.length === 0 ? project : { ...project, assets: project.assets.filter(asset => !assetIds.includes(asset.id)) }
}
