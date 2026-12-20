import { firstLanguageOf } from '../format/languages'
import { withValueWords } from './valueWords'
import { normalizeName } from '../format/names'
import { FORMAT_VERSION, type ChapterDocument, type Environment, type ProjectDocument, type StoredCondition } from '../format/storyFormat'
import type { ImportedChapter, ImportResult, StoryNode } from '../importer/importTypes'
import { importedNodesOf } from '../importer/storyNodes'
import { required } from '../shared/required'
import { withCharacterWords } from './characterWords'
import { withEndingNames } from './endingNames'
import type { ImportRegistries, NodeStoring } from './importRegistries'
import { registriesOfImport } from './registriesOfImport'
import { shownWith } from './shownWith'
import type { RegistryCreations } from './stageRegistry'
import { storeCondition } from './storeCondition'
import { storeDungeons } from './storeDungeons'
import { storeNodes } from './storeNodes'

export interface StoredImport {
    /** A new project document. The one given is left untouched. */
    project: ProjectDocument
    /** In the order of the import, already appended to `project.chapterOrder`. */
    chapters: ChapterDocument[]
    /**
     * New scenes appended to `project.sceneOrder`. A scene named like a scene of the project replaces
     * it, keeping its identifier.
     */
    scenes: ChapterDocument[]
    /** Registry entries the import created because the text named them. */
    created: RegistryCreations
}

/** A scene of the project, which plays may name, with the values its `[stop walking]` give every dungeon's decision. */
export interface KnownScene {
    name: string
    id: string
    stopValues?: readonly string[]
}

/** Where the import comes from, for `importedFrom`, and the language the import was told its text is in. */
export interface ImportSource {
    fileName: string | null
    language?: string
}

/**
 * Turns a checked import into documents: identifiers for chapters and nodes, decisions,
 * characters, backgrounds and music added to the project, names replaced by identifiers.
 *
 * Expects an import without errors, `checkReferences` included: a reference that cannot be
 * resolved throws. `knownScenes` are the scenes of the project, which `[play]` may name.
 */
export function storeImport(
    result: ImportResult,
    project: ProjectDocument,
    source: ImportSource,
    environment: Environment,
    knownScenes: readonly KnownScene[] = [],
): StoredImport {
    const now = environment.now()
    const importedNodes = importedNodesOf(result)
    const knownOffers = {
        dungeons: (project.dungeons ?? []).map(dungeon => dungeon.name),
        stopValues: [...new Set(knownScenes.flatMap(scene => scene.stopValues ?? []))],
    }
    const registries = registriesOfImport(result, project, importedNodes, environment, knownOffers)
    // Plays may name scenes written further down: every scene has its identifier before any node is stored.
    const { sceneIds, importedSceneIds } = sceneIdsOfImport(result.scenes, knownScenes, environment)
    // The language the text is in: what it says, else what the import was told, else the story's first.
    const language = result.language ?? source.language ?? firstLanguageOf(project)
    const dungeonStoring: NodeStoring = { ...registries, environment, sceneIds, dungeonIds: new Map() }
    const dungeons = result.dungeons === undefined ? project.dungeons : storeDungeons(project.dungeons ?? [], result.dungeons, dungeonStoring, language)
    const dungeonIds = new Map((dungeons ?? []).map(dungeon => [normalizeName(dungeon.name), dungeon.id]))
    const storing: NodeStoring = { ...dungeonStoring, dungeonIds }
    const document = (chapter: ImportedChapter, id: string, condition?: StoredCondition): ChapterDocument => ({
        formatVersion: FORMAT_VERSION,
        id,
        title: chapter.title,
        ...(condition === undefined ? {} : { condition }),
        importedFrom: { fileName: source.fileName, importedAt: now },
        nodes: storeNodes(chapter.nodes, storing),
        createdAt: now,
        updatedAt: now,
    })
    // `[only if]` belongs to chapters: a scene is played when asked, and the import reports one under a scene's heading.
    const chapters = result.chapters.map(chapter => document(
        chapter,
        environment.createId(),
        chapter.condition === undefined ? undefined : storeCondition(chapter.condition, storing),
    ))
    const scenes = result.scenes.map((scene, index) => document(scene, required(importedSceneIds[index])))

    return {
        project: {
            ...projectWithRegistries(project, registries, result, importedNodes, language),
            ...(dungeons === undefined ? {} : { dungeons }),
            chapterOrder: [...project.chapterOrder, ...chapters.map(chapter => chapter.id)],
            sceneOrder: [...project.sceneOrder, ...scenes.map(scene => scene.id).filter(sceneId => !project.sceneOrder.includes(sceneId))],
            updatedAt: now,
        },
        chapters,
        scenes,
        created: registries.stage.created,
    }
}

/** Every scene's identifier by name: the project's, then the import's, a scene named like one of the project keeping its identifier. */
function sceneIdsOfImport(
    scenes: readonly ImportedChapter[],
    knownScenes: readonly { name: string; id: string }[],
    environment: Environment,
): { sceneIds: Map<string, string>; importedSceneIds: string[] } {
    const sceneIds = new Map(knownScenes.map(scene => [normalizeName(scene.name), scene.id]))
    const importedSceneIds = scenes.map(scene => {
        const name = normalizeName(scene.title ?? '')
        const id = sceneIds.get(name) ?? environment.createId()

        sceneIds.set(name, id)
        return id
    })

    return { sceneIds, importedSceneIds }
}

/** The project with what the registries hold once every node is stored. */
function projectWithRegistries(
    project: ProjectDocument,
    registries: ImportRegistries,
    result: ImportResult,
    importedNodes: readonly StoryNode[],
    language: string,
): ProjectDocument {
    const { decisions, counters, reading, askedNames, stage, endings, memories, styles } = registries

    return {
        ...project,
        decisions: withValueWords(decisions.all(), result.decisions, language),
        counters: counters.all(),
        ...(registries.foeStats.length === 0 ? {} : { foeStats: registries.foeStats }),
        ...(reading.lists.all().length === 0 ? {} : { lists: reading.lists.all() }),
        shown: shownWith(project.shown, result.shown, decisions.all(), counters.all(), language),
        askedNames: askedNames.all(),
        endings: withEndingNames(endings.all(), importedNodes, language),
        memories: memories.all(),
        styles: styles.all(),
        characters: withCharacterWords(stage.characters, result.characterNames ?? [], language),
        backgrounds: stage.backgrounds,
        music: stage.music,
        sounds: stage.sounds,
        illustrations: stage.illustrations,
        videos: stage.videos,
    }
}
