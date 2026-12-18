import {
    chapterIn,
    firstLanguageOf,
    languagesOf,
    omit,
    withoutEntry,
    type ChapterDocument,
    type ChapterView,
    type ProjectDocument,
} from '@cyberdeck/core'

/** What the languages of an open project are read and changed through. */
export interface ProjectLanguagesDependencies {
    /** The project as last stored. */
    project: () => ProjectDocument
    /** Every chapter and scene stored, every language in them. */
    storedChapters: () => readonly ChapterDocument[]
    /** The stored chapters and scenes in the project's order. */
    storedDocuments: () => readonly ChapterDocument[]
    /** Stores a whole document, every language in it, then the project. */
    storeDocument: (document: ChapterDocument) => Promise<void>
    saveProject: (project: ProjectDocument) => Promise<void>
    /** The date a change to the project is stored with. */
    now: () => string
}

/**
 * The languages of an open project: the one the editor shows the story in, the languages added to
 * the story or taken out of it, and the language a story of one is written in.
 */
export class ProjectLanguages {
    /** The language the editor shows the story in: chapters and scenes are read, written and imported in it. */
    private shown: string

    constructor(private readonly dependencies: ProjectLanguagesDependencies) {
        this.shown = firstLanguageOf(dependencies.project())
    }

    get language(): string {
        return this.shown
    }

    /** Shows the story in another of its languages, or in a new one, added to the story. */
    async show(language: string) {
        const project = this.dependencies.project()

        if (!languagesOf(project).includes(language)) {
            await this.dependencies.saveProject({
                ...project,
                languages: [...languagesOf(project), language],
                updatedAt: this.dependencies.now(),
            })
        }
        this.shown = language
    }

    /** Takes a language with no text yet out of the story: one added by mistake. The first cannot go. */
    async remove(language: string) {
        const first = firstLanguageOf(this.dependencies.project())
        const others = languagesOf(this.dependencies.project()).slice(1)
        const chapters = this.dependencies.storedChapters()

        if (
            language === first
            || !others.includes(language)
            || chapters.some(chapter => (chapter.translations?.[language]?.nodes.length ?? 0) > 0)
        ) {
            return
        }

        for (const chapter of chapters.filter(candidate => candidate.translations?.[language] !== undefined)) {
            const translations = withoutEntry(chapter.translations ?? {}, language)
            const rest = omit(chapter, 'translations')

            await this.dependencies.storeDocument(Object.keys(translations).length === 0 ? rest : { ...rest, translations })
        }
        await this.dependencies.saveProject({
            ...this.dependencies.project(),
            languages: [first, ...others.filter(other => other !== language)],
            updatedAt: this.dependencies.now(),
        })

        if (this.shown === language) {
            this.shown = first
        }
    }

    /** The language a story of one language is written in, set right: its text stays as it is. */
    async change(language: string) {
        const project = this.dependencies.project()
        const languages = languagesOf(project)

        if (languages.length !== 1 || languages[0] === language) {
            return
        }
        const endings = project.endings.map(ending => {
            const shownAs = ending.translations?.[firstLanguageOf(project)]
            const rest = omit(ending, 'translations')

            return shownAs === undefined ? rest : { ...rest, translations: { [language]: shownAs } }
        })

        await this.dependencies.saveProject({
            ...project,
            locale: language,
            languages: [language],
            endings,
            updatedAt: this.dependencies.now(),
        })
        this.shown = language
    }

    /** Chapters then scenes in a language, the one an import's text is in: hollow where it has no text yet. */
    documentsIn(language: string): ChapterView[] {
        const project = this.dependencies.project()

        return this.dependencies.storedDocuments().map(document => chapterIn(document, language, project))
    }
}
