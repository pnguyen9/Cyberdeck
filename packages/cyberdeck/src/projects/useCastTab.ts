import {
    dungeonPictures,
    dungeonsOf,
    FONT_EXTENSIONS,
    MEDIA_TYPES_BY_EXTENSION,
    unusedNames,
    type Facing,
    type Framing,
    type UnusedName,
} from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { computed, ref, shallowRef, watch } from 'vue'
import { addedFilesReport, heavyPicturesWarning } from './addedFilesReport'
import type { FontWidthMeasurer, PictureMeasurer } from './editorSurroundings'
import { useFoldedSections } from './foldedSections'
import { readGivenFiles, type PickedFile } from './givenFiles'
import type { FileMatch } from './session/projectAssets'
import type { ProjectModel } from './session/projectModel'
import type { Messages } from '../i18n/messages'

/** The font files the drop area takes, each becoming a font named after its file. */
export const FONT_FILE_EXTENSIONS: readonly string[] = FONT_EXTENSIONS.map(extension => `.${extension}`)

/**
 * The files the drop area offers to choose: every kind a game carries, `.jpeg` beside `.jpg`, and ZIP
 * files of them. The media types let a system that names a file oddly still offer it.
 */
export const ACCEPTED_CAST_FILES = [
    'image/*,audio/*,video/mp4,video/webm',
    ...Object.keys(MEDIA_TYPES_BY_EXTENSION).map(extension => `.${extension}`),
    '.jpeg',
    '.zip',
].join(',')

/** The files the drop area's help gives as examples, each going to the entry named like it, captions last. */
export const DROP_EXAMPLES = {
    files: ['rooftop.jpg', 'marie-smile.png', 'calm.ogg', 'door.ogg', 'opening.webm'],
    captions: 'opening.vtt',
} as const

export interface CastTabDependencies extends Pick<ProjectModel, 'open' | 'project' | 'everyText' | 'act'> {
    measureFontWidth: FontWidthMeasurer
    measurePicture: PictureMeasurer
    /** The editor's language, which lists are joined in. */
    locale: () => Locale
    messages: () => Messages['cast']
}

/** Each kind of file in a section of its own, titled by its message, folded until opened. A filter shows one kind alone. */
const SECTION_TITLES = {
    characters: 'characters',
    backgrounds: 'backgrounds',
    illustrations: 'illustrations',
    music: 'music',
    sounds: 'sounds',
    videos: 'videos',
    dungeons: 'dungeons',
    frames: 'frames',
    unusedKept: 'notUsed',
    fonts: 'fonts',
} as const

export type CastSectionKind = keyof typeof SECTION_TITLES

/** An entry of the cast and the file it is drawn or played from, if it has one yet. */
export interface CastEntry {
    id: string
    name: string
    fileName: string | null
    /** The file's name, or that it has none. */
    fileText: string
    /** Whether it has its file yet, which the tab shows by colour. */
    fileStatus: 'present' | 'missing'
    /** The address of its picture, for a thumbnail. */
    imageUrl: string | null
}

/** A framing chosen for a character's pictures, `project` drawing them as the project does. */
const framingOf = (value: string): Framing | null => value === 'fullBody' || value === 'upperBody' ? value : null
const facingOf = (value: string): Facing | null => value === 'left' || value === 'right' ? value : null

/**
 * The cast of a project: its characters, backgrounds, illustrations, music, sounds, videos, the pictures
 * its dungeons are drawn with, frames and fonts, each with the file it has or that it lacks one, the entries kept though the story names
 * them no longer, and the files the author gives, matched to the entries named like them.
 */
export function useCastTab(dependencies: CastTabDependencies) {
    const { open, project, everyText, act, measureFontWidth, measurePicture, messages } = dependencies

    /** Addresses of the image files, for thumbnails. A file that cannot be read has none, the others still shown. */
    const imageUrls = shallowRef<ReadonlyMap<string, string>>(new Map())

    watch(project, async current => {
        const urls = new Map<string, string>()

        for (const asset of current.assets.filter(candidate => candidate.mediaType.startsWith('image/'))) {
            try {
                urls.set(asset.id, await open.assetUrl(asset.id))
            } catch {
                continue
            }
        }
        imageUrls.value = urls
    }, { immediate: true })

    const fileNameOf = (assetId: string | null) => project.value.assets.find(asset => asset.id === assetId)?.fileName ?? null
    const imageUrlOf = (assetId: string | null) => assetId === null ? null : (imageUrls.value.get(assetId) ?? null)
    const entry = (id: string, name: string, assetId: string | null): CastEntry => {
        const fileName = fileNameOf(assetId)

        return {
            id,
            name,
            fileName,
            fileText: fileName ?? messages().noFile,
            fileStatus: fileName === null ? 'missing' : 'present',
            imageUrl: imageUrlOf(assetId),
        }
    }

    const projectFraming = computed(() => project.value.characterFraming ?? 'fullBody')
    /** The choice of a character drawn as the project draws them, which says how that is. */
    const asProjectText = computed(() => messages().framingAsProject({ framing: messages().framings[projectFraming.value] }))
    const characters = computed(() => project.value.characters.map(character => {
        /** The character whose pictures it shows, `[character: card1 = card]`: its own wait for no file. */
        const lenderName = project.value.characters.find(candidate => candidate.id === character.picturesFrom)?.name ?? null
        const expressions = character.picturesFrom === undefined
            ? character.expressions.map(expression => entry(expression.id, expression.name, expression.assetId))
            : []
        const speaksOnly = lenderName === null && expressions.length === 0

        return {
            id: character.id,
            name: character.name,
            drawnFacing: character.drawnFacing ?? 'viewer',
            nameColor: character.nameColor ?? null,
            framing: character.framing ?? 'project',
            /** Whose pictures it shows, or that it only speaks. */
            note: lenderName === null ? (speaksOnly ? messages().speaksOnly : null) : messages().showsPicturesOf({ lender: lenderName }),
            expressions,
        }
    }))
    const backgrounds = computed(() => project.value.backgrounds.map(background => entry(background.id, background.name, background.assetId)))
    const music = computed(() => project.value.music.map(track => entry(track.id, track.name, track.assetId)))
    const sounds = computed(() => project.value.sounds.map(sound => entry(sound.id, sound.name, sound.assetId)))
    const illustrations = computed(() =>
        project.value.illustrations.map(illustration => entry(illustration.id, illustration.name, illustration.assetId)))
    const videos = computed(() => project.value.videos.map(video => {
        const captionsFileName = fileNameOf(video.captionsAssetId ?? null)

        return {
            ...entry(video.id, video.name, video.assetId),
            captionsText: captionsFileName === null ? messages().noCaptions : messages().captions({ fileName: captionsFileName }),
        }
    }))
    const fonts = computed(() => project.value.fonts.map(font => ({
        ...entry(font.id, font.name, font.assetId),
        widthText: messages().fontWidth({ percent: Math.round(font.widthScale * 100) }),
        /** The CSS declaration that draws text in this font. */
        familyCss: `font-family: "${font.name}"`,
    })))
    /** Each dungeon with the pictures it is drawn with, each where it is seen from or what it is; dungeons drawn with none left out. */
    const dungeons = computed(() => dungeonsOf(project.value).flatMap(dungeon => {
        const pictures = dungeonPictures(dungeon, project.value.characters).map(picture => {
            if (picture.kind === 'view') {
                const background = project.value.backgrounds.find(candidate => candidate.id === picture.backgroundId)

                return {
                    ...entry(picture.backgroundId, background?.name ?? '?', background?.assetId ?? null),
                    key: `${picture.square} ${picture.facing}`,
                    placeText: messages().viewPlace({ square: picture.square, facing: picture.facing }),
                    isWide: true,
                }
            }
            const character = project.value.characters.find(candidate => candidate.id === picture.characterId)
            const assetId = character?.expressions.find(expression => expression.id === picture.expressionId)?.assetId ?? null
            const isPiece = picture.kind === 'piece'

            return {
                ...entry(picture.expressionId, isPiece ? picture.piece : character?.name ?? '?', assetId),
                key: picture.expressionId,
                placeText: isPiece ? messages().wallPiece({ wallSet: picture.wallSet }) : messages().standingPlace({ letter: picture.letter }),
                isWide: isPiece,
            }
        })

        return pictures.length === 0 ? [] : [{ id: dungeon.id, name: dungeon.name, pictures }]
    }))
    /** The frames of the text box and the name plate, when the project has their pictures. */
    const frames = computed(() => (['textBox', 'namePlate'] as const).flatMap(frame => {
        const assetId = project.value.frames[frame]
        const fileName = fileNameOf(assetId)

        return fileName === null ? [] : [{ frame, fileName, targetText: messages().frameTarget[frame], imageUrl: imageUrlOf(assetId) }]
    }))

    const expressions = computed(() => characters.value.flatMap(character => character.expressions))
    const drawnAndPlayed = computed(() => [
        ...expressions.value,
        ...backgrounds.value,
        ...illustrations.value,
        ...music.value,
        ...sounds.value,
        ...videos.value,
    ])
    const hasNoEntries = computed(() =>
        [characters, backgrounds, illustrations, music, sounds, videos].every(entries => entries.value.length === 0))
    /** That some entries have no file yet, players seeing a placeholder in their place. */
    const missingText = computed(() => {
        const missing = drawnAndPlayed.value.filter(candidate => candidate.fileName === null).length

        return missing === 0 ? null : messages().missingFiles({ count: missing })
    })

    const characterNameOf = (characterId: string) => project.value.characters.find(character => character.id === characterId)?.name ?? '?'
    const describeUnused = (name: UnusedName) =>
        name.kind === 'expression'
            ? messages().unusedExpression({ character: characterNameOf(name.characterId), expression: name.name })
            : messages().unusedEntry[name.kind]({ name: name.name })
    /** Entries the story names no longer, which keep a file or a setting: removed only when the author says so. */
    const unusedKept = computed(() =>
        unusedNames(project.value, everyText.value).filter(name => name.isKept).map(name => ({ name, description: describeUnused(name) })))

    const dungeonPictureEntries = computed(() => dungeons.value.flatMap(dungeon => dungeon.pictures))
    /** "3 without a file", for the title of a section whose entries lack some. */
    const withoutFileText = (entries: readonly { fileName: string | null }[]) => {
        const missing = entries.filter(candidate => candidate.fileName === null).length

        return missing === 0 ? null : messages().withoutFile({ count: missing })
    }
    /** Each section's count, and how many of its entries have no file. */
    const sections = computed((): Record<CastSectionKind, { count: number; missingText: string | null }> => ({
        characters: { count: characters.value.length, missingText: withoutFileText(expressions.value) },
        backgrounds: { count: backgrounds.value.length, missingText: withoutFileText(backgrounds.value) },
        illustrations: { count: illustrations.value.length, missingText: withoutFileText(illustrations.value) },
        music: { count: music.value.length, missingText: withoutFileText(music.value) },
        sounds: { count: sounds.value.length, missingText: withoutFileText(sounds.value) },
        videos: { count: videos.value.length, missingText: withoutFileText(videos.value) },
        dungeons: { count: dungeonPictureEntries.value.length, missingText: withoutFileText(dungeonPictureEntries.value) },
        frames: { count: frames.value.length, missingText: null },
        unusedKept: { count: unusedKept.value.length, missingText: null },
        fonts: { count: fonts.value.length, missingText: withoutFileText(fonts.value) },
    }))
    const kindsPresent = computed(() => (Object.keys(sections.value) as CastSectionKind[]).filter(kind => sections.value[kind].count > 0))
    const folding = useFoldedSections(kindsPresent)
    const filterKinds = computed(() => kindsPresent.value.map(kind => ({ kind, label: messages()[SECTION_TITLES[kind]] })))

    /** What became of the files given last. */
    const lastMatches = shallowRef<readonly FileMatch[]>([])
    const heavyWarning = computed(() => heavyPicturesWarning(lastMatches.value, messages(), dependencies.locale()))

    /** Gives each file to the entry named like it, then says what became of them. */
    async function addFiles(picked: Iterable<PickedFile>) {
        const files = await readGivenFiles(picked)

        if (files.length === 0) {
            return
        }

        let report = () => ''

        await act(async () => {
            const matches = await open.addFiles(files, measureFontWidth, measurePicture)
            const { project: added } = open

            lastMatches.value = matches
            report = () => addedFilesReport(matches, added, messages(), dependencies.locale())
        }, () => report())
    }

    const isDraggingOver = ref(false)

    function dragOver() {
        isDraggingOver.value = true
    }
    function dragLeave() {
        isDraggingOver.value = false
    }
    function drop(picked: Iterable<PickedFile>) {
        isDraggingOver.value = false
        return addFiles(picked)
    }

    function removeUnused(name: UnusedName) {
        return act(() => open.removeUnusedName(name), () => messages().unusedRemoved({ entry: describeUnused(name) }))
    }

    function setNameColor(characterId: string, color: string | null) {
        return act(() => open.setNameColor(characterId, color))
    }

    /**
     * How a character's pictures are drawn, or `project` to draw them as the project does. With no
     * character, the project's own way.
     */
    function setFraming(characterId: string | null, value: string) {
        return act(() => open.setFraming(characterId, framingOf(value)))
    }

    /** Which way a character's pictures face, `viewer` for straight ahead. */
    function setDrawnFacing(characterId: string, value: string) {
        return act(() => open.setDrawnFacing(characterId, facingOf(value)))
    }

    return {
        projectFraming,
        asProjectText,
        characters,
        backgrounds,
        illustrations,
        music,
        sounds,
        videos,
        dungeons,
        fonts,
        frames,
        unusedKept,
        hasNoEntries,
        missingText,
        sections,
        kindsPresent,
        filterKinds,
        kindShown: folding.kindShown,
        showKind: folding.showKind,
        isShown: folding.isShown,
        isOpen: folding.isOpen,
        toggleSection: folding.toggleSection,
        heavyWarning,
        isDraggingOver,
        dragOver,
        dragLeave,
        drop,
        addFiles,
        removeUnused,
        setNameColor,
        setFraming,
        setDrawnFacing,
    }
}
