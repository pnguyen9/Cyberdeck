import { counterById, counterNameOf } from '../format/foeCounters'
import { writtenAmount } from '../format/counterNumbers'
import { listName, listPlaceText, listValueText } from '../format/lists'
import type { ProjectDocument, StoredCondition } from '../format/storyFormat'

/** Conditions as their tags read, for the storyboard and the text written back: `Trust > 2`, `remembered Key and Mood is calm`. */

/** A comparison as a condition reads: `is`, `is not`, or the sign itself. */
function operatorWords(operator: string): string {
    return operator === '=' ? 'is' : operator === '!=' ? 'is not' : operator
}

function counterInBraces(counterId: string | undefined, project: ProjectDocument): string {
    return `{${counterNameOf(project, counterId)}}`
}

type ConditionOf<Type extends StoredCondition['type']> = Extract<StoredCondition, { type: Type }>

type ConditionText<Type extends StoredCondition['type']> = (condition: ConditionOf<Type>, project: ProjectDocument) => string

const listItemText: ConditionText<'listItem'> = (condition, project) => {
    const place = listPlaceText(condition.place, project)
    const verb = condition.negated ? 'is not' : 'is'

    return `${listName(condition.listId, project)} ${place} ${verb} ${listValueText(condition.value, project)}`
}

const listSizeText: ConditionText<'listSize'> = (condition, project) => {
    const compared = condition.otherCounterId === undefined ? String(condition.amount) : counterInBraces(condition.otherCounterId, project)

    return `${listName(condition.listId, project)} size ${operatorWords(condition.operator)} ${compared}`
}

const counterText: ConditionText<'counter'> = (condition, project) => {
    const counter = counterById(project, condition.counterId)
    const compared = condition.otherCounterId === undefined
        ? writtenAmount(condition.amount, counter ?? {})
        : counterInBraces(condition.otherCounterId, project)

    return `${counter?.name ?? '?'} ${operatorWords(condition.operator)} ${compared}`
}

const isText: ConditionText<'is'> = (condition, project) => {
    const decision = project.decisions.find(candidate => candidate.id === condition.decisionId)
    const value = decision?.values.find(candidate => candidate.id === condition.valueId)

    return `${decision?.name ?? '?'} ${condition.negated ? 'is not' : 'is'} ${value?.name ?? '?'}`
}

const rememberedText: ConditionText<'remembered'> = (condition, project) => {
    const memory = project.memories.find(candidate => candidate.id === condition.memoryId)

    return `${condition.negated ? 'not ' : ''}remembered ${memory?.name ?? '?'}`
}

const endingSeenText: ConditionText<'endingSeen'> = (condition, project) => {
    const ending = project.endings.find(candidate => candidate.id === condition.endingId)

    return `${condition.negated ? 'not ' : ''}seen ending ${ending?.name ?? '?'}`
}

/** Parts joined by `and` or `or`, a part joining the other way in brackets. */
function joinedText(condition: ConditionOf<'and' | 'or'>, project: ProjectDocument): string {
    return condition.conditions
        .map(part => part.type !== 'and' && part.type !== 'or' || part.type === condition.type
            ? describeCondition(part, project)
            : `(${describeCondition(part, project)})`)
        .join(` ${condition.type} `)
}

const CONDITION_TEXTS: { [Type in StoredCondition['type']]: ConditionText<Type> } = {
    listItem: listItemText,
    listSize: listSizeText,
    counter: counterText,
    is: isText,
    noFoes: condition => condition.negated ? 'foes are left' : 'no foes are left',
    remembered: rememberedText,
    endingSeen: endingSeenText,
    and: joinedText,
    or: joinedText,
}

export function describeCondition(condition: StoredCondition, project: ProjectDocument): string {
    const describe = CONDITION_TEXTS[condition.type] as ConditionText<StoredCondition['type']>

    return describe(condition, project)
}
