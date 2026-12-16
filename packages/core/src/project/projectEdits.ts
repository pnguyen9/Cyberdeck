import { shownWhileNotZero, withShown, type EndingsShownWhen, type GameDetails, type ProjectDocument, type ShownWhen } from '../format/storyFormat'

/*
 * Changes an author makes to a project in Cyberdeck. Each returns new documents, with `updatedAt`
 * set on what changed. Storing them is the caller's business.
 */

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
