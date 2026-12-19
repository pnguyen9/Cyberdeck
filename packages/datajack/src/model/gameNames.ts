import type { ProjectDocument } from '@cyberdeck/core'

/** A game's name, with its own names in its other languages by language code: what the library's reports name it by. */
export interface GameNames {
    readonly name: string
    readonly inLanguages?: Readonly<Partial<Record<string, { readonly name?: string }>>>
}

/** A project's names, as a report keeps them. */
export function gameNamesOf(project: Pick<ProjectDocument, 'name' | 'details'>): GameNames {
    const { inLanguages } = project.details

    return inLanguages === undefined ? { name: project.name } : { name: project.name, inLanguages }
}

/** A game's name in Datajack's language: its own there, where its author gave one, else its main name. */
export function gameNameIn(game: GameNames, locale: string): string {
    const inLanguages = game.inLanguages ?? {}
    const language = Object.keys(inLanguages).find(code => code.split('-')[0] === locale)

    return (language === undefined ? undefined : inLanguages[language]?.name) ?? game.name
}
