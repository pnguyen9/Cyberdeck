import { computed, ref } from 'vue'
import { isMissingChapters } from '@cyberdeck/core'
import { storyLocale, useLocale } from '../i18n/locale'
import { messagesIn, useStageMessages } from '../i18n/messages'
import { usePlayback, type PlaybackRefusal } from '../playback/usePlayback'
import { useAuthorStyles } from './authorStyles'
import type { PlayerOptions } from './playerOptions'
import type { PictureSurroundings } from './pictureSurroundings'
import type { PlayerSurroundings } from './playerSurroundings'
import { useAskedCode } from './useAskedCode'
import { useAskedName } from './useAskedName'
import { useAskedNumber } from './useAskedNumber'
import { useCues } from './useCues'
import { useNotice } from './useNotice'
import { usePanels } from './usePanels'
import { usePicturesAhead } from './usePicturesAhead'
import { usePlayerScreen } from './usePlayerScreen'
import { usePlayerSession, type SessionParts } from './usePlayerSession'
import { useProgress } from './useProgress'
import { useSaves } from './useSaves'

/**
 * The game a player shows, apart from its controls and its layout: the session and its runtime, the
 * profile's progress, the cues, the playback and what the screen shows of it, the saves, the pictures
 * readied ahead, and the names, numbers and codes asked. `pictureSurroundings` ready the pictures and draw
 * the stage kept with saves. `input` is read once the session starts, since the controls are built
 * over this game. `lessMotion` softens the stage's effects.
 */
export function usePlayerGame(
    options: PlayerOptions,
    surroundings: PlayerSurroundings,
    pictureSurroundings: Pick<PictureSurroundings, 'pictures' | 'feet' | 'stagePictures'>,
    input: () => SessionParts['input'],
    lessMotion: () => boolean,
) {
    const { props, settings, parts } = options
    const { scheduler, clock, now, audio, saveFiles, authorStyles, newSeed, page: playerPage } = surroundings
    const locale = useLocale()
    const messages = useStageMessages()
    /** The end screen speaks the game's language, whoever plays it. */
    const storyText = computed(() => messagesIn(storyLocale(props.story.project)).story)
    const session = usePlayerSession({
        story: props.story,
        page: playerPage,
        now,
        newSeed,
        resumeFrom: () => props.resumeFrom,
        resumesFromMap: () => props.resumesFromMap,
        parts: () => ({ progress: playerProgress, cues, input: input(), playback, prepareAhead, autosave, resume }),
    })
    const { runtime, catalog, onActed } = session
    const panels = usePanels()
    /** The text box and the menu hidden, to look at the picture. Any input shows them again. */
    const isTextHidden = ref(false)
    const missingChapters = computed(() => isMissingChapters(props.story))
    const playerProgress = useProgress({
        runtime,
        story: () => props.story,
        saveStore: () => props.saveStore,
        now,
        isMissingChapters: () => missingChapters.value,
    })
    /** What this profile has seen of the game over every playthrough. Loaded before the game starts. */
    const { progress, notePlayedNow } = playerProgress
    const cues = useCues({
        audio,
        catalog,
        settings: () => settings.value,
        language: () => props.story.project.locale,
        step: () => runtime.snapshot.step,
        page: () => playback.page.value,
        names: {
            speaker: () => screen.speakerName.value,
            asked: () => asked.value?.name ?? null,
            askedNumber: () => askedNumber.value?.counter.name ?? null,
            askedCode: () => askedCode.value?.name ?? null,
        },
        isSkipping: () => playback.isSkipping.value,
        pauseTyping: () => playback.pauseTyping(),
        resumeTyping: () => playback.resumeTyping(),
        lessMotion,
        animate: (layer, animation) => parts.stageLayers()?.animate(layer, animation),
    })
    const { playingVideo, replayVoice } = cues
    const playback = usePlayback({
        runtime,
        scheduler,
        clock,
        settings: () => settings.value,
        showsTitleCards: () => props.story.project.chapterTitleCards,
        ignoresLocks: () => props.ignoresLocks,
        skipsUnread: () => props.skipsUnread,
        hasReachedEnding: () => progress.value.endingIds.length > 0,
        wasPageRead: playerProgress.wasPageRead,
        isVideoPlaying: () => playingVideo.value !== null,
        isVoicePlaying: () => cues.isVoicePlaying.value,
        wasVoiceHeard: () => cues.wasVoiceHeard.value,
        isPanelOpen: () => panels.openPanel.value !== 'none',
        isTextHidden: () => isTextHidden.value,
        stopMessages: () => messages.value.player.stopped,
        hooks: {
            onActed,
            onDecision: notePlayedNow,
            onChoosing: playerProgress.recordChoosing,
            onWentBack: playerProgress.forgetPendingIfUndone,
            onReturnedToPage: replayVoice,
            onRefused,
        },
    })
    const { snapshot, decide } = playback
    const screen = usePlayerScreen({
        story: () => props.story,
        catalog,
        runtime,
        playback,
        isVideoPlaying: () => playingVideo.value !== null,
        askedName: () => asked.value?.name ?? null,
        askedNumberName: () => askedNumber.value?.counter.name ?? null,
        askedCodeName: () => askedCode.value?.name ?? null,
        isMissingChapters: () => missingChapters.value,
        endingIdsReached: () => progress.value.endingIds,
        screenMessages: () => messages.value.player,
        endMessages: () => storyText.value,
    })
    /** Counters shown as bars, as they stand. The snapshot changes whenever one of them may. */
    const gauges = computed(() => snapshot.value.stage.gauges.length === 0 ? [] : runtime.gaugesShown())
    const { message: notice, show: showNotice } = useNotice(scheduler)
    const { pictures, feet, stagePictures } = pictureSurroundings
    const saves = useSaves({
        runtime,
        story: () => props.story,
        saveStore: () => props.saveStore,
        now,
        scheduler,
        files: saveFiles,
        newSeed,
        drawStage: stage => stagePictures(stage, catalog, feet.known),
        progress: playerProgress,
        playback,
        replayVoice,
        panels,
        lockedNote: () => screen.lockedNote.value,
        messages: () => messages.value.player,
        locale: () => locale.value,
        showNotice,
    })
    const { autosave, resume } = saves
    const { prepareAhead } = usePicturesAhead({
        runtime,
        story: () => props.story,
        catalog,
        scheduler,
        clock,
        readyPicture: url => void pictures.preparePicture(url),
        readyFeet: url => void feet.measure(url),
    })
    /** A grid of picture buttons, with what its list holds at each place. */
    const grid = computed(() => snapshot.value.step.type === 'grid' ? snapshot.value.step : null)
    const { asked, typedName, answer } = useAskedName({
        step: () => snapshot.value.step,
        askedNames: () => props.story.project.askedNames,
        answer: typed => decide(() => runtime.answer(typed)),
    })
    const { askedNumber, typedNumber, boundsNote, typedNumberNote, isTypedNumberTaken, answerNumber } = useAskedNumber({
        step: () => snapshot.value.step,
        counters: () => props.story.project.counters,
        locale: () => props.story.project.locale,
        messages: () => messages.value.player,
        answer: units => decide(() => runtime.answerNumber(units)),
    })
    const { askedCode, typedCode, typedCodeNote, isTypedCodeTaken, answerCode } = useAskedCode({
        step: () => snapshot.value.step,
        decisions: () => props.story.project.decisions,
        messages: () => messages.value.player,
        answer: typed => decide(() => runtime.answerCode(typed)),
    })
    /** The line of the end screen telling how many endings were reached, for a story that has endings. */
    const endingsLine = computed(() => {
        const { reached, counted } = screen.endingsReached.value

        return props.story.project.endings.length > 0 ? storyText.value.endingsReached({ reached, total: counted }) : null
    })

    useAuthorStyles(authorStyles, () => props.story.project.css, catalog.fonts)

    function onRefused(refusal: PlaybackRefusal) {
        showNotice(refusal === 'locked' ? screen.lockedNote.value ?? '' : messages.value.player.skipsReadTextOnly)
    }

    return {
        messages, session, panels, isTextHidden, missingChapters, playerProgress, cues, playback, screen, gauges, notice, showNotice,
        saves, grid, asked, typedName, answer, askedNumber, typedNumber, boundsNote, typedNumberNote, isTypedNumberTaken, answerNumber,
        askedCode, typedCode, typedCodeNote, isTypedCodeTaken, answerCode, endingsLine,
    }
}

export type PlayerGame = ReturnType<typeof usePlayerGame>
