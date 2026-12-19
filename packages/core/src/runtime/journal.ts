import { shownAmount } from '../format/counterNumbers'
import { shownWhileNotZero, type ProjectDocument } from '../format/storyFormat'
import { valueShown, type HeldValues } from './storyValues'
import { wordsIn } from '../format/wordsByLanguage'

/** A decision or a counter as the journal shows it: a decision's values held, a counter's number. */
export interface JournalEntry {
    id: string
    name: string
    kind: 'decision' | 'counter'
    /** The values a decision holds, each an item. For a counter, its number alone. */
    items: string[]
}

export interface Journal {
    entries: JournalEntry[]
    /** The endings reached, when the author shows them. Null otherwise. */
    endings: { reached: string[]; total: number } | null
}

/**
 * What the player may see of what they hold, as the author chose with `[shown]`:
 * - what is shown always;
 * - the counters shown while they are not zero;
 * - once the profile has reached any ending, what is shown after one.
 *
 * A decision shows while it holds something, and a bag shows its items until they are taken away. A
 * counter shows its number, 0 included, unless it is shown only while not zero.
 */
export function journalOf(project: ProjectDocument, held: HeldValues, endingIds: readonly string[]): Journal {
    const afterAnEnding = endingIds.length > 0
    const whileNotZero = new Set(shownWhileNotZero(project.shown))
    const shownIds = [...project.shown.always, ...whileNotZero, ...(afterAnEnding ? project.shown.afterAnEnding : [])]
    const decisions = new Map(project.decisions.map(decision => [decision.id, decision]))
    const counters = new Map(project.counters.map(counter => [counter.id, counter]))
    // The words players read for a name shown, `[shown: Trust as Confiance]`, in the language played.
    const nameShown = (entry: { id: string; name: string }) => wordsIn(project.shown.names?.[entry.id], project) ?? entry.name
    const entries = shownIds.flatMap((id): JournalEntry[] => {
        const decision = decisions.get(id)

        if (decision !== undefined) {
            const valueIds = Object.hasOwn(held.decisions, id) ? held.decisions[id] ?? [] : []
            const items = valueIds.flatMap(valueId => {
                const value = decision.values.find(candidate => candidate.id === valueId)

                return value === undefined ? [] : [valueShown(value, project)]
            })

            return items.length === 0 ? [] : [{ id, name: nameShown(decision), kind: 'decision', items }]
        }
        const counter = counters.get(id)

        if (counter !== undefined) {
            const count = Object.hasOwn(held.counters, id) ? held.counters[id] ?? 0 : counter.initial

            return count === 0 && whileNotZero.has(id)
                ? []
                : [{ id, name: nameShown(counter), kind: 'counter', items: [shownAmount(count, counter, project.locale)] }]
        }
        return []
    })
    const showsEndings = project.shown.endings === 'always' || (project.shown.endings === 'afterAnEnding' && afterAnEnding)
    const named = project.endings.filter(ending => endingIds.includes(ending.id)).map(ending => ending.name)

    return { entries, endings: showsEndings ? { reached: named, total: project.endings.length } : null }
}

/** Whether the story shows players anything at all, now: otherwise the menu offers no journal. */
export function hasJournal(project: ProjectDocument, endingIds: readonly string[]): boolean {
    const { always, afterAnEnding, endings } = project.shown

    return (
        always.length > 0
        || shownWhileNotZero(project.shown).length > 0
        || endings === 'always'
        || (endingIds.length > 0 && (afterAnEnding.length > 0 || endings === 'afterAnEnding'))
    )
}
