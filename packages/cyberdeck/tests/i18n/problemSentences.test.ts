import { GAUGE_COLORS, type ImportProblem, type ImportProblemCode } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { describe, expect, it } from 'vitest'
import { cyberdeckLanguages, messagesIn } from '../../src/i18n/messages'
import { problemMessage, problemWording } from '../../src/i18n/problemSentences'

const locales = Object.keys(cyberdeckLanguages) as Locale[]
const colors = GAUGE_COLORS.join(', ')

function problem(code: ImportProblemCode, fields: Partial<ImportProblem> = {}): ImportProblem {
    return { severity: 'error', code, line: 1, ...fields }
}

/** The problems worded one way for a directive written empty and another quoting what was written. */
const BLANK_OR_WRITTEN = [
    'invalidAdd',
    'invalidAsk',
    'invalidAskCode',
    'invalidAskNumber',
    'invalidSharedPictures',
    'invalidList',
    'invalidTake',
    'invalidSort',
    'invalidMark',
    'invalidWalk',
    'invalidView',
] as const

/** The declarations worded one way when made twice in one text and another when the first is elsewhere. */
const TWICE_OR_ELSEWHERE = ['duplicateStyle', 'duplicateDecision', 'duplicateCounter'] as const

describe.each(locales)('problem messages in %s', (locale) => {
    const text = messagesIn(locale).problem
    const sentence = (code: ImportProblemCode, fields?: Partial<ImportProblem>) => problemMessage(problem(code, fields), locale)

    it.each(BLANK_OR_WRITTEN)('word %s for a blank directive and for one quoting what was written', (code) => {
        expect(sentence(code)).toBe(text[code].blank)
        expect(sentence(code, { subject: 'Trust two' })).toBe(text[code].written({ subject: 'Trust two' }))
    })

    it.each(TWICE_OR_ELSEWHERE)('word %s for a declaration made twice here and for one already made elsewhere', (code) => {
        expect(sentence(code, { subject: 'Trust' })).toBe(text[code].twice({ subject: 'Trust' }))
        expect(sentence(code, { subject: 'Trust', suggestion: 'Chapter 2' })).toBe(text[code].elsewhere({ subject: 'Trust', suggestion: 'Chapter 2' }))
    })

    it('word a mark’s only if that changes nothing, suggesting the picture’s own when the square shows one', () => {
        expect(sentence('markConditionUnused', { subject: 'Lid is Open' })).toBe(text.markConditionUnused.alone({ subject: 'Lid is Open' }))
        expect(sentence('markConditionUnused', { subject: 'Lid is Open', suggestion: 'barrel' }))
            .toBe(text.markConditionUnused.picture({ subject: 'Lid is Open', suggestion: 'barrel' }))
        expect(sentence('markConditionUnused', { subject: 'Lid is Open', suggestion: 'barrel' })).toContain('show barrel only if Lid is Open')
    })

    it('word a line of dialogue with no speaker apart from one whose speaker says nothing', () => {
        expect(sentence('emptyDialogue')).toBe(text.emptyDialogue.blank)
        expect(sentence('emptyDialogue', { subject: 'Marie' })).toBe(text.emptyDialogue.written({ subject: 'Marie' }))
    })

    it('name the gauge colours whether the gauge is blank, written or holds an unknown word', () => {
        expect(sentence('invalidGauge')).toBe(text.invalidGauge.blank({ colors }))
        expect(sentence('invalidGauge', { subject: 'HP' })).toBe(text.invalidGauge.written({ subject: 'HP', colors }))
        expect(sentence('gaugeWord', { subject: 'purple' })).toBe(text.gaugeWord({ subject: 'purple', colors }))
    })

    it('word a counter value with decimals for a counter of whole numbers apart from one keeping fewer decimals', () => {
        const nameAndValue = { name: 'Trust', value: '1.5' }

        expect(sentence('counterTooPrecise', { nameAndValue, suggestion: '0' })).toBe(text.counterTooPrecise.wholeNumbers({ counter: 'Trust', value: '1.5' }))
        expect(sentence('counterTooPrecise', { nameAndValue: { name: 'Trust', value: '1.255' }, suggestion: '2' }))
            .toBe(text.counterTooPrecise.decimals({ counter: 'Trust', kept: 2, value: '1.255' }))
    })

    it('word a known directive with its own message, and any other with the shared one', () => {
        expect(sentence('invalidStageDirective', { subject: 'music' })).toBe(text.invalidStageDirective.music)
        expect(sentence('invalidStageDirective', { subject: 'fade out' })).toBe(text.invalidStageDirective['fade-out'])
        expect(sentence('invalidStageDirective', { subject: 'fade-out' })).toBe(text.invalidStageDirective.anyOther({ subject: 'fade-out' }))
        expect(sentence('invalidStageDirective', { subject: 'dance' })).toBe(text.invalidStageDirective.anyOther({ subject: 'dance' }))
    })
})

describe('problem messages naming a value given to a decision or a counter', () => {
    const english = (code: ImportProblemCode, fields: Partial<ImportProblem>) => problemMessage(problem(code, fields), 'en')

    it('say the counter and the value that is not a number', () => {
        expect(english('counterNeedsNumber', { subject: 'Fear: a lot', nameAndValue: { name: 'Fear', value: 'a lot' } })).toBe(
            'Fear is a counter: it holds numbers, not “a lot”. [set] can also draw one at random: [set: Fear = random 1 6].',
        )
    })

    it('say the decision and the value still used elsewhere', () => {
        expect(english('decisionValueStillUsed', { subject: 'Path: left', nameAndValue: { name: 'Path', value: 'left' } })).toBe(
            '“left” is still used elsewhere as a value of Path: keep it in the list, or change those places first (the Index shows them).',
        )
    })

    it('say whole a name and a value that hold ": " themselves', () => {
        const nameAndValue = { name: 'Act: one', value: 'the end: maybe' }
        const subject = 'Act: one: the end: maybe'

        expect(english('decisionValueStillUsed', { subject, nameAndValue })).toBe(
            '“the end: maybe” is still used elsewhere as a value of Act: one: keep it in the list, or change those places first (the Index shows them).',
        )
        expect(english('counterTooPrecise', { subject, nameAndValue, suggestion: '0' })).toBe(
            'Act: one counts in whole numbers: the end: maybe has decimals. Declare it with the decimals it should keep, [counter: Act: one = 0.00] for hundredths.',
        )
    })

    it('say them in French too', () => {
        expect(problemMessage(problem('counterNeedsNumber', { nameAndValue: { name: 'Peur', value: 'beaucoup' } }), 'fr')).toBe(
            'Peur est un compteur\u00a0: il contient des nombres, pas «\u00a0beaucoup\u00a0». [set] peut aussi tirer un nombre au hasard\u00a0: [set: Peur = random 1 6].',
        )
    })
})

describe('problem wording', () => {
    it('words each problem in the language it is asked in', () => {
        let locale: Locale = 'en'
        const describeProblem = problemWording(() => locale)
        const unknown = problem('unclosedBracket')
        const english = describeProblem(unknown)

        locale = 'fr'
        expect([english, describeProblem(unknown)]).toEqual([problemMessage(unknown, 'en'), problemMessage(unknown, 'fr')])
        expect(english).not.toBe(problemMessage(unknown, 'fr'))
    })
})
