import { describe, expect, it } from 'vitest'
import { languageChoices, languageLabel, languageOfPicked } from '../../src/i18n/languageNames'

describe('language names', () => {
    it('names a language for the editor, then in its own when that differs, then by its code', () => {
        expect(languageLabel('fr', 'en')).toBe('French — français (fr)')
        expect(languageLabel('de', 'fr')).toBe('allemand — Deutsch (de)')
        expect(languageLabel('en', 'en')).toBe('English (en)')
        expect(languageLabel('fr', 'fr')).toBe('français (fr)')
        expect(languageLabel('', 'en')).toBe('')
    })

    it('offers every two-letter language, in the alphabetical order of the editor\'s names', () => {
        const choices = languageChoices('en')
        const labels = choices.map(choice => choice.label)

        expect(choices).toHaveLength(183)
        expect(choices.slice(0, 2)).toEqual([{ code: 'ab', label: 'Abkhazian (ab)' }, { code: 'aa', label: 'Afar (aa)' }])
        expect(labels).toEqual([...labels].sort((first, second) => first.localeCompare(second, 'en')))
        expect(languageChoices('fr')[0]).toEqual({ code: 'ab', label: 'abkhaze — Abkhazian (ab)' })
    })

    it('reads the language a picker\'s text names: a label, a code typed in full, or none', () => {
        expect(languageOfPicked('French — français (fr)')).toBe('fr')
        expect(languageOfPicked('English (en) ')).toBe('en')
        expect(languageOfPicked('pt-BR')).toBe('pt-BR')
        expect(languageOfPicked('fr')).toBe('fr')
        expect(languageOfPicked('Fren')).toBeNull()
        expect(languageOfPicked('xx')).toBeNull()
    })
})
