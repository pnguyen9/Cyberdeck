import { computed, readonly, ref, shallowRef, watch } from 'vue'
import { firstLanguageOf, languageNameOrCode, type GameWordsInLanguage } from '@cyberdeck/core'
import { coverShape, type CoverSize } from './coverShape'
import { readGivenFiles, type PickedFile } from './givenFiles'
import type { ProjectModel } from './session/projectModel'
import type { Messages } from '../i18n/messages'
import { isHeavyPicture, isMadeOfPixels, type PictureSize } from '../model/pictureSize'

export interface DetailsTabDependencies extends Pick<ProjectModel, 'open' | 'project' | 'act' | 'language'> {
    messages: () => Pick<Messages['details'], 'saved' | 'coverChanged' | 'coverRemoved' | 'nameIn' | 'descriptionIn'>
    /** The editor's language, which language names are written in. */
    locale: () => string
}

/**
 * The fields of the game's details the author writes: its description and credits, and its name and description in
 * the language the story is shown in, when that is not its first.
 */
export type DetailsField = 'description' | 'credits' | 'name' | 'descriptionIn'

/**
 * The game's details: its description and credits, saved when a field is left, and its cover, chosen,
 * removed, and measured once drawn to tell the author when the library would cut it or it is heavy.
 */
export function useDetailsTab(dependencies: DetailsTabDependencies) {
    const { open, project, act, messages, language, locale } = dependencies
    const description = ref(project.value.details.description)
    const credits = ref(project.value.details.credits)
    /** Whether the story is shown in another language than its first: the game's name and description in it are written apart. */
    const isTranslation = computed(() => language.value !== firstLanguageOf(project.value))
    const wordsShown = () => project.value.details.inLanguages?.[language.value]
    const nameInLanguage = ref(wordsShown()?.name ?? '')
    const descriptionInLanguage = ref(wordsShown()?.description ?? '')
    const languageName = computed(() => languageNameOrCode(language.value, locale()))
    const labels = computed(() => ({
        name: messages().nameIn({ language: languageName.value }),
        description: messages().descriptionIn({ language: languageName.value }),
    }))
    const coverUrl = shallowRef<string | null>(null)
    /** The cover's size when the library would cut it, measured once it is drawn. Null for none. */
    const cutCover = ref<CoverSize | null>(null)
    /** The cover's size when it is large enough to weigh on the library, measured once it is drawn. Null for none. */
    const heavyCover = ref<PictureSize | null>(null)

    /** Whether the game has a cover, which the author may remove even when its file cannot be read. */
    const hasCover = computed(() => project.value.details.coverAssetId !== null)

    /** A cover whose file cannot be read is drawn as none. */
    watch(() => project.value.details.coverAssetId, async coverAssetId => {
        try {
            coverUrl.value = coverAssetId === null ? null : await open.assetUrl(coverAssetId)
        } catch {
            coverUrl.value = null
        }
    }, { immediate: true })

    watch(coverUrl, () => {
        cutCover.value = null
        heavyCover.value = null
    })

    watch(language, () => {
        nameInLanguage.value = wordsShown()?.name ?? ''
        descriptionInLanguage.value = wordsShown()?.description ?? ''
    })

    /** Saved when the field is left, so that typing is not interrupted. */
    function save(field: DetailsField) {
        if (field === 'name' || field === 'descriptionIn') {
            saveInLanguage(field === 'name' ? 'name' : 'description', field === 'name' ? nameInLanguage.value : descriptionInLanguage.value)
            return
        }
        const value = field === 'description' ? description.value : credits.value

        if (value !== project.value.details[field]) {
            void act(() => open.updateDetails({ [field]: value }), () => messages().saved)
        }
    }

    /** The game's name or description in the language shown, saved when it changed: left empty, players read the story's own. */
    function saveInLanguage(field: keyof GameWordsInLanguage, written: string) {
        if (written.trim() !== (wordsShown()?.[field] ?? '')) {
            void act(() => open.updateGameWordInLanguage(field, written), () => messages().saved)
        }
    }

    async function chooseCover(picked: Iterable<PickedFile> | null) {
        const [file] = await readGivenFiles(picked ?? [])

        if (file !== undefined) {
            await act(() => open.setCover(file), () => messages().coverChanged)
        }
    }

    async function removeCover() {
        await act(() => open.setCover(null), () => messages().coverRemoved)
    }

    /** The cover drawn at its natural size, `width` by `height`. */
    function measureCover(width: number, height: number) {
        const { assets, details } = project.value
        const mediaType = assets.find(asset => asset.id === details.coverAssetId)?.mediaType ?? ''

        cutCover.value = coverShape(width, height)
        heavyCover.value = isMadeOfPixels(mediaType) && isHeavyPicture({ width, height }) ? { width, height } : null
    }

    return {
        description,
        credits,
        isTranslation,
        nameInLanguage,
        descriptionInLanguage,
        labels,
        coverUrl: readonly(coverUrl),
        hasCover,
        cutCover: readonly(cutCover),
        heavyCover: readonly(heavyCover),
        save,
        chooseCover,
        removeCover,
        measureCover,
    }
}
