import type { ProjectDocument, StoredCondition } from '../format/storyFormat'
import { describeCondition } from '../storyboard/describeCondition'

type Requirement = Exclude<StoredCondition, { type: 'and' | 'or' }>

/**
 * A condition as a tag writes it: alternatives of requirements, with `and` binding tighter than `or`,
 * since the syntax has no parentheses.
 */
export function conditionText(condition: StoredCondition, project: ProjectDocument): string {
    return alternativesOf(condition)
        .map(requirements => requirements.map(requirement => describeCondition(requirement, project)).join(' and '))
        .join(' or ')
}

/**
 * The condition as alternatives (`or`) of requirements (`and`). `and` is distributed over `or` where
 * needed.
 */
function alternativesOf(condition: StoredCondition): Requirement[][] {
    switch (condition.type) {
        case 'or':
            return condition.conditions.flatMap(alternativesOf)
        case 'and':
            return condition.conditions.map(alternativesOf).reduce<Requirement[][]>(
                (combined, part) => combined.flatMap(left => part.map(right => [...left, ...right])),
                [[]],
            )
        default:
            return [[condition]]
    }
}
