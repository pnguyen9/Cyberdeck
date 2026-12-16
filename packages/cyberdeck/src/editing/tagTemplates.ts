import type { TagTextMessages } from '../i18n/tagTextMessages'

/** Templates to insert, by group. A `|` marks where the caret goes. Without one, it goes at the end. */
export const TAG_TEMPLATES: { id: keyof TagTextMessages['templates']; text: string; group: keyof TagTextMessages['templateGroups'] }[] = [
    { id: 'background', text: '[bg: ', group: 'stage' },
    { id: 'transition', text: '[transition: fade]', group: 'stage' },
    { id: 'music', text: '[music: ', group: 'stage' },
    { id: 'sound', text: '[sound: ', group: 'stage' },
    { id: 'voice', text: '[voice: ', group: 'stage' },
    { id: 'video', text: '[video: ', group: 'stage' },
    { id: 'illustration', text: '[illustration: ', group: 'stage' },
    { id: 'shake', text: '[shake]', group: 'screen' },
    { id: 'flash', text: '[flash]', group: 'screen' },
    { id: 'fadeOut', text: '[fade out: 1s]', group: 'screen' },
    { id: 'fadeIn', text: '[fade in: 1s]', group: 'screen' },
    { id: 'tint', text: '[tint: ', group: 'screen' },
    { id: 'style', text: '[style: ', group: 'screen' },
    { id: 'fullScreenText', text: '[text: full]', group: 'screen' },
    { id: 'boxText', text: '[text: box]', group: 'screen' },
    { id: 'clear', text: '[clear]', group: 'screen' },
    { id: 'enter', text: '[enter: ', group: 'characters' },
    { id: 'exit', text: '[exit: ', group: 'characters' },
    { id: 'move', text: '[move: ', group: 'characters' },
    { id: 'expression', text: '[', group: 'characters' },
    { id: 'pause', text: '[wait: 1]', group: 'characters' },
    { id: 'choice', text: '[choice: |]\n> \n> ', group: 'story' },
    { id: 'ifEnd', text: '[if: |]\n\n[end]', group: 'story' },
    { id: 'elseIf', text: '[else if: |]', group: 'story' },
    { id: 'else', text: '[else]', group: 'story' },
    { id: 'decision', text: '[decision: | = ]', group: 'story' },
    { id: 'set', text: '[set: ', group: 'story' },
    { id: 'unset', text: '[unset: ', group: 'story' },
    { id: 'counter', text: '[counter: | = 0]', group: 'story' },
    { id: 'add', text: '[add: ', group: 'story' },
    { id: 'ask', text: '[ask: | = ]', group: 'story' },
    { id: 'askNumber', text: '[ask number: | = 0, from 0 to 100]', group: 'story' },
    { id: 'gauge', text: '[gauge: | / 100 numbers]', group: 'story' },
    { id: 'timedChoice', text: '[choice: | 10s]\n> \n> \n> … = Silent [timeout]', group: 'story' },
    { id: 'loopEnd', text: '[loop]\n|\n[end]', group: 'story' },
    { id: 'break', text: '[break]', group: 'story' },
    { id: 'play', text: '[play: ', group: 'story' },
    { id: 'onlyIf', text: '[only if: |]', group: 'story' },
    { id: 'remember', text: '[remember: ', group: 'story' },
    { id: 'forget', text: '[forget: ', group: 'story' },
    { id: 'ending', text: '[ending: ', group: 'story' },
    { id: 'toBeContinued', text: '[to be continued: ', group: 'story' },
]
const TEMPLATE_GROUPS = ['stage', 'screen', 'characters', 'story'] as const

/** The templates under their group, the groups in the order the menu shows them. */
export const TAG_TEMPLATES_BY_GROUP = TEMPLATE_GROUPS.map(group => ({
    group,
    templates: TAG_TEMPLATES.filter(template => template.group === group),
}))
