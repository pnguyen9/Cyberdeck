import {
    createGameArchive,
    createProjectBackup,
    exportText,
    findPathTo,
    languagesOf,
    projectIn,
    toSave,
    type ChapterDocument,
    type ChapterView,
    type LeftOutChapters,
    type PageLayout,
    type PlayableStory,
    type ProjectDocument,
    type SaveData,
} from '@cyberdeck/core'
import type { ProjectStore } from './projectStore'

/** Why a preview does not start where asked as a player would reach it, if it does not. */
export type PreviewNote = 'reachedWithEarlierPlaythroughs' | 'unreached'

/** What an open project's game, text, backup and previews are made from. */
export interface ProjectExportDependencies {
    /** Where the project's files are read from. */
    store: ProjectStore
    /** The project as last stored. */
    project: () => ProjectDocument
    /** The stored chapters and scenes in the project's order, every language in them. */
    storedDocuments: () => ChapterDocument[]
    /** The language the editor shows the story in. */
    language: () => string
    /** The chapters in the project's order, in the language shown. */
    chapters: () => ChapterView[]
    /** The scenes in the project's order, in the language shown. */
    scenes: () => ChapterView[]
    /** An address the page can show or play an asset from. */
    assetUrl: (assetId: string) => Promise<string>
}

/** What an open project gives out: the game players download, the story as text, a backup, and the story to preview. */
export class ProjectExport {
    constructor(private readonly dependencies: ProjectExportDependencies) {}

    /**
     * The game players download: the chapters chosen and the files they use, in the languages chosen
     * (every one by default), the story's first among them.
     */
    exportGame(
        release: string,
        includedChapterIds: readonly string[],
        exportedAt: Date,
        languages: readonly string[] = languagesOf(this.dependencies.project()),
        leftOutChapters: LeftOutChapters = 'named',
    ): Promise<Uint8Array<ArrayBuffer>> {
        const project = this.dependencies.project()

        return createGameArchive({
            project,
            chapters: this.dependencies.storedDocuments(),
            includedChapterIds,
            leftOutChapters,
            languages,
            readAsset: asset => this.dependencies.store.readAsset(project.id, asset.id),
            release,
            exportedAt,
        })
    }

    /**
     * The whole story as text, with its decisions declared, to become a project again. Or chapters or
     * scenes as text, to replace their own after editing. With the layout the pages were cut for,
     * paragraphs read as written.
     */
    exportText(chapterIds: readonly string[] | null, paragraphsAsWrittenFor: PageLayout | null = null): string {
        const project = this.dependencies.project()
        const chapters = this.dependencies.chapters()
        const scenes = this.dependencies.scenes()
        const asWritten = { language: this.dependencies.language(), ...(paragraphsAsWrittenFor === null ? {} : { paragraphsAsWrittenFor }) }

        return chapterIds === null
            ? exportText(project, chapters, { declareDecisions: true, scenes, ...asWritten })
            : exportText(project, chapters.filter(chapter => chapterIds.includes(chapter.id)), {
                declareDecisions: false,
                scenes: scenes.filter(scene => chapterIds.includes(scene.id)),
                allScenes: scenes,
                ...asWritten,
            })
    }

    backup(now: Date): Promise<Uint8Array<ArrayBuffer>> {
        const project = this.dependencies.project()

        return createProjectBackup(
            project,
            this.dependencies.storedDocuments(),
            asset => this.dependencies.store.readAsset(project.id, asset.id),
            now,
        )
    }

    /**
     * The story ready to play at a page or choice, as a save made there would resume it. A path to it
     * is searched from the start of its chapter, then from the start of the story, then with every
     * memory and ending taken as known. `note` says when the path is only possible that last way, or
     * when there is none at all.
     */
    async previewFrom(
        chapterId: string,
        nodeId: string,
        now: Date,
    ): Promise<{ story: PlayableStory; resumeFrom: SaveData | null; note: PreviewNote | null }> {
        const fromChapter = await this.playable(chapterId)
        const whole = await this.playable(null)
        const project = this.dependencies.project()
        const everythingKnown = {
            memoryIds: project.memories.map(memory => memory.id),
            endingIds: project.endings.map(ending => ending.id),
        }
        const attempts: { story: PlayableStory; found: () => ReturnType<typeof findPathTo>; note: PreviewNote | null }[] = [
            { story: fromChapter, found: () => findPathTo(fromChapter, nodeId), note: null },
            { story: whole, found: () => findPathTo(whole, nodeId), note: null },
            { story: whole, found: () => findPathTo(whole, nodeId, everythingKnown), note: 'reachedWithEarlierPlaythroughs' },
        ]

        for (const attempt of attempts) {
            const found = attempt.found()

            if (found !== null) {
                return { story: attempt.story, resumeFrom: toSave(attempt.story, found.state, now.toISOString()), note: attempt.note }
            }
        }
        return { story: fromChapter, resumeFrom: null, note: 'unreached' }
    }

    /** The story as Datajack plays it, from the start or from a chapter. */
    async playable(fromChapterId: string | null = null): Promise<PlayableStory> {
        const order = this.dependencies.project().chapterOrder
        const start = fromChapterId === null ? 0 : Math.max(0, order.indexOf(fromChapterId))
        const assetUrls = new Map<string, string>()

        for (const asset of this.dependencies.project().assets) {
            assetUrls.set(asset.id, await this.dependencies.assetUrl(asset.id))
        }
        // In the language shown, as a player who picked it would play it.
        return {
            project: { ...projectIn(this.dependencies.project(), this.dependencies.language()), chapterOrder: order.slice(start) },
            chapters: [...this.dependencies.chapters(), ...this.dependencies.scenes()],
            assetUrls,
        }
    }
}
