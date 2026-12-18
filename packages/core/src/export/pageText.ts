import { nameOf } from '../format/names'
import type { ProjectDocument, StoredPage } from '../format/storyFormat'
import { characterName } from '../storyboard/stageCommandText'
import { directiveText } from './directiveText'

/**
 * The page's text as written, after who speaks. Its inline directives are put back where the
 * typewriter reaches them. Its styled parts stand between `[style: …]` and `[style: none]`. The
 * closing `[style: none]` is left out at the end of the paragraph, where it is needless.
 */
export function pageText(page: StoredPage, project: ProjectDocument): string {
    // Dialogue is always a dash and a name when imported. Pages of dialogue without a speaker, found
    // in older projects, come back as an unknown voice.
    const opening = page.kind === 'narration'
        ? ''
        : `— ${page.speakerId === null ? '???' : characterName(page.speakerId, project)}: `
    // At one offset, a style ends before the next one begins, and both come before the commands there.
    const insertions = [
        ...(page.styles ?? []).flatMap(span => [
            ...(span.end < page.text.length ? [{ offset: span.end, order: 0, text: '[style: none]' }] : []),
            { offset: span.start, order: 1, text: `[style: ${nameOf(project.styles, span.styleId)}]` },
        ]),
        ...page.inlineCommands.map(command => ({ offset: command.offset, order: 2, text: directiveText(command, project) })),
    ].sort((first, second) => first.offset - second.offset || first.order - second.order)
    let text = ''
    let position = 0

    for (const insertion of insertions) {
        text += page.text.slice(position, insertion.offset) + insertion.text
        position = insertion.offset
    }
    return opening + text + page.text.slice(position)
}
