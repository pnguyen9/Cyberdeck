import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useFoldedSections } from '../../src/projects/foldedSections'

type Kind = 'character' | 'place' | 'item'

/** Folded sections over the kinds a tab holds, which the test changes as entries come and go. */
function sectionsOver(...kinds: Kind[]) {
    const kindsPresent = ref<Kind[]>(kinds)

    return { kindsPresent, sections: useFoldedSections(kindsPresent) }
}

describe('folded sections', () => {
    it('shows every kind present, each folded, until one is chosen', () => {
        const { sections } = sectionsOver('character', 'place')

        expect(sections.kindShown.value).toBe('all')
        expect(sections.isShown('character')).toBe(true)
        expect(sections.isShown('place')).toBe(true)
        expect(sections.isShown('item')).toBe(false)
        expect(sections.isOpen('character')).toBe(false)
    })

    it('shows a chosen kind alone, its section opened, and every kind again with its sections as they were', () => {
        const { sections } = sectionsOver('character', 'place')

        sections.showKind('place')
        expect(sections.kindShown.value).toBe('place')
        expect(sections.isShown('place')).toBe(true)
        expect(sections.isShown('character')).toBe(false)
        expect(sections.isOpen('place')).toBe(true)
        sections.showKind('all')
        expect(sections.kindShown.value).toBe('all')
        expect(sections.isShown('character')).toBe(true)
        expect(sections.isOpen('place')).toBe(true)
        expect(sections.isOpen('character')).toBe(false)
    })

    it('opens and folds a section by itself, leaving the others', () => {
        const { sections } = sectionsOver('character', 'place')

        sections.toggleSection('character', true)
        sections.toggleSection('place', true)
        sections.toggleSection('character', false)
        expect(sections.isOpen('character')).toBe(false)
        expect(sections.isOpen('place')).toBe(true)
        expect([...sections.openSections.value]).toEqual(['place'])
    })

    it('falls back to every kind when the kind shown disappears, and keeps it once it is back', () => {
        const { kindsPresent, sections } = sectionsOver('character', 'place')

        sections.showKind('character')
        kindsPresent.value = ['place']
        expect(sections.kindShown.value).toBe('all')
        expect(sections.isShown('place')).toBe(true)
        expect(sections.isShown('character')).toBe(false)
        kindsPresent.value = ['character', 'place']
        expect(sections.kindShown.value).toBe('character')
        expect(sections.isShown('place')).toBe(false)
    })
})
