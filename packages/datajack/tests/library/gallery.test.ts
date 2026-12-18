import type { PlayableStory, ProgressData } from '@cyberdeck/core'
import { emptyProgress } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { messagesIn } from '../../src/i18n/messages'
import { useGallery } from '../../src/library/useGallery'
import { someStory } from '../someSave'

function illustratedStory(): PlayableStory {
    const story = someStory('The Letter')

    return {
        ...story,
        project: {
            ...story.project,
            illustrations: [
                { id: 'harbour', name: 'The harbour', assetId: 'harbour-picture' },
                { id: 'letter', name: 'The letter', assetId: null },
                { id: 'lighthouse', name: 'The lighthouse', assetId: 'lighthouse-picture' },
            ],
        },
        assetUrls: new Map([['harbour-picture', 'blob:harbour'], ['lighthouse-picture', 'blob:lighthouse']]),
    }
}

function galleryOf(illustrationIds: string[]) {
    const story = illustratedStory()
    const progress = ref<ProgressData>({ ...emptyProgress(story), illustrationIds })
    const closes: string[] = []
    /** What the gallery asked of the page's focus. */
    const focus: string[] = []
    const locale = ref<Locale>('en')
    const gallery = useGallery({
        story: () => story,
        progress: () => progress.value,
        close: () => closes.push('closed'),
        messages: () => messagesIn(locale.value).gallery,
        locale: () => locale.value,
        keyboardLayout: () => null,
        screen: { focusShown: () => focus.push('shown'), restoreFocus: () => focus.push('restored') },
    })

    return { gallery, progress, closes, focus, locale }
}

describe('the gallery', () => {
    it('opens the illustrations seen, with their picture, and keeps the others locked', () => {
        const { gallery } = galleryOf(['harbour', 'letter'])

        expect(gallery.tiles.value).toEqual([
            { id: 'harbour', name: 'The harbour', isSeen: true, url: 'blob:harbour' },
            { id: 'letter', name: 'The letter', isSeen: true, url: null },
            { id: 'lighthouse', name: 'The lighthouse', isSeen: false, url: 'blob:lighthouse' },
        ])
        expect(gallery.seenLine.value).toBe('2 of 3 seen')
    })

    it('counts again as the progress grows, in the screens\' language', () => {
        const { gallery, progress, locale } = galleryOf([])

        expect(gallery.seenLine.value).toBe('0 of 3 seen')
        progress.value = { ...progress.value, illustrationIds: ['lighthouse'] }
        expect(gallery.seenLine.value).toBe('1 of 3 seen')
        locale.value = 'fr'
        expect(gallery.seenLine.value).toBe('1 vue sur 3')
    })

    it('shows an illustration on the whole screen until Escape or a click', () => {
        const { gallery, closes } = galleryOf(['harbour'])
        const harbour = { id: 'harbour', name: 'The harbour', isSeen: true, url: 'blob:harbour' }

        gallery.show(harbour)
        expect(gallery.shown.value).toEqual(harbour)
        gallery.pressKey('Escape')
        expect(gallery.shown.value).toBeNull()
        expect(closes).toEqual([])

        gallery.show(harbour)
        gallery.hide()
        expect(gallery.shown.value).toBeNull()
    })

    it('gives the focus to the illustration once drawn, and back when it goes', async () => {
        const { gallery, focus } = galleryOf(['harbour'])

        gallery.show({ id: 'harbour', name: 'The harbour', isSeen: true, url: 'blob:harbour' })
        expect(focus).toEqual([])
        await nextTick()
        expect(focus).toEqual(['shown'])
        gallery.pressKey('Escape')
        expect(focus).toEqual(['shown', 'restored'])
    })

    it('closes on Escape when no illustration is shown, and ignores other keys', () => {
        const { gallery, closes } = galleryOf(['harbour'])

        gallery.pressKey('Enter')
        expect(closes).toEqual([])
        gallery.pressKey('Escape')
        expect(closes).toEqual(['closed'])
    })

    it('names the key that closes it in the screens’ language', () => {
        const { gallery, locale } = galleryOf([])

        expect(gallery.escapeKey.value).toBe('Esc')
        locale.value = 'fr'
        expect(gallery.escapeKey.value).toBe('Échap')
    })
})
