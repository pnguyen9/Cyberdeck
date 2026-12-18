import { computed, readonly, ref, shallowRef, watch } from 'vue'
import type { detailsMessages } from '../i18n/detailsMessages'
import { coverShape, type CoverSize } from './coverShape'
import { readGivenFiles, type PickedFile } from './givenFiles'
import type { ProjectModel } from './session/projectModel'

export interface DetailsTabDependencies extends Pick<ProjectModel, 'open' | 'project' | 'act'> {
    messages: () => Pick<typeof detailsMessages.en, 'saved' | 'coverChanged' | 'coverRemoved'>
}

/** The fields of the game's details the author writes. */
export type DetailsField = 'description' | 'credits'

/**
 * The game's details: its description and credits, saved when a field is left, and its cover, chosen,
 * removed, and measured once drawn to tell the author when the library would cut it.
 */
export function useDetailsTab(dependencies: DetailsTabDependencies) {
    const { open, project, act, messages } = dependencies
    const description = ref(project.value.details.description)
    const credits = ref(project.value.details.credits)
    const coverUrl = shallowRef<string | null>(null)
    /** The cover's size when the library would cut it, measured once it is drawn. Null for none. */
    const cutCover = ref<CoverSize | null>(null)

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
    })

    /** Saved when the field is left, so that typing is not interrupted. */
    function save(field: DetailsField) {
        const value = field === 'description' ? description.value : credits.value

        if (value !== project.value.details[field]) {
            void act(() => open.updateDetails({ [field]: value }), messages().saved)
        }
    }

    async function chooseCover(picked: Iterable<PickedFile> | null) {
        const [file] = await readGivenFiles(picked ?? [])

        if (file !== undefined) {
            await act(() => open.setCover(file), messages().coverChanged)
        }
    }

    async function removeCover() {
        await act(() => open.setCover(null), messages().coverRemoved)
    }

    /** The cover drawn at its natural size, `width` by `height`. */
    function measureCover(width: number, height: number) {
        cutCover.value = coverShape(width, height)
    }

    return {
        description,
        credits,
        coverUrl: readonly(coverUrl),
        hasCover,
        cutCover: readonly(cutCover),
        save,
        chooseCover,
        removeCover,
        measureCover,
    }
}
