import { nameOf, squarePlaceText, type BacklogEntry, type ProjectDocument } from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'

/** What the log says of a walk: the party coming into a dungeon, arriving on a mark, or leaving by a way out. */
export function walkLogText(
    entry: Extract<BacklogEntry, { type: 'walk' }>,
    project: ProjectDocument,
    messages: Pick<Messages['player'], 'walkEntered' | 'walkMark' | 'walkLeft'>,
): string {
    switch (entry.event) {
        case 'enter':
            return messages.walkEntered({ dungeon: entry.dungeon.name })
        case 'mark':
            return messages.walkMark({ square: squarePlaceText(entry.square), facing: entry.facing })
        case 'leave': {
            const decision = project.decisions.find(candidate => candidate.id === entry.dungeon.decisionId)

            return messages.walkLeft({ wayOut: nameOf(decision?.values, entry.mark?.wayOutValueId) })
        }
    }
}
