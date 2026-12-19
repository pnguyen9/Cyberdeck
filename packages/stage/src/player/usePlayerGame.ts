import { computed, ref } from 'vue'
import { cardKey, dungeonsOf, isMissingChapters, valueShown } from '@cyberdeck/core'
import { storyLocale, useLocale } from '../i18n/locale'
import { messagesIn, useStageMessages } from '../i18n/messages'
import { usePlayback, type PlaybackRefusal } from '../playback/usePlayback'
import { useAuthorStyles } from './authorStyles'
import type { PlayerOptions } from './playerOptions'
import type { PictureSurroundings } from './pictureSurroundings'
import type { PlayerSurroundings } from './playerSurroundings'
import { useAskedQuestion } from './useAskedQuestion'
import { useCues } from './useCues'
import { useNotice } from './useNotice'
import { usePanels } from './usePanels'
import { usePicturesAhead } from './usePicturesAhead'
import { usePlayerScreen } from './usePlayerScreen'
import { usePlayerSession, type SessionParts } from './usePlayerSession'
import { useProgress } from './useProgress'
import { useSaves } from './useSaves'
import { useRememberedOption } from './useRememberedOption'
import { useCardTargets } from './useCardTargets'
import { usePlaceHeading } from './usePlaceHeading'
import { cardIdentity, partyPlace } from './partyCards'
import { useStreet } from './useStreet'
import { useWalk } from './useWalk'
import { walkSound } from './walkSounds'
import { useWalkPlace } from './useWalkPlace'
import { useDungeonMap } from './useDungeonMap'
import { listText } from '../i18n/listText'

/**
 * The game a player shows, apart from its controls and its layout: the session and its runtime, the
 * profile's progress, the cues, the playback and what the screen shows of it, the saves, the pictures
 * readied ahead, the question asked, the walk through a dungeon with its map, a choice shown as a street and the option picked last.
 * `pictureSurroundings` ready the pictures and draw the stage kept with saves. `input` is read once the session starts, since the controls are built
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
    /**
     * The words the game writes among the story's own, in the game's language whoever plays it, so that a story never
     * reads in two languages: the end screen, a walk's and a street's lines, the compass, the place heading and the log's lines.
     * The menus, the panels and the notices speak the player's language.
     */
    const gameLocale = computed(() => storyLocale(props.story.project))
    const storyMessages = computed(() => messagesIn(gameLocale.value))
    const storyText = computed(() => storyMessages.value.story)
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
            // The asked question is built further down, over the playback: its label is read once called.
            asked: () => askedLabel(),
        },
        isSkipping: () => playback.isSkipping.value,
        pauseTyping: () => playback.pauseTyping(),
        resumeTyping: () => playback.resumeTyping(),
        lessMotion,
        animate: (target, animation) => {
            parts.stageLayers()?.animate(target, animation)

            if ('characterId' in target) {
                parts.partyRow()?.animate(cardKey(target), animation)
                parts.foesRow()?.animate(cardKey(target), animation)
            }
        },
        checkParty: () => {
            if (runtime.snapshot.stage.party.length > 0) {
                panels.open('party')
            }
        },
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
        // Read once called, as the asked question and the walk are built further down.
        askedLabel: () => askedLabel(),
        walkDescription: () => walk.description.value,
        streetDescription: () => street.description.value,
        placeNews: () => placeHeading.news.value,
        isMissingChapters: () => missingChapters.value,
        endingIdsReached: () => progress.value.endingIds,
        screenMessages: () => messages.value.player,
        storyLines: () => storyMessages.value.player,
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
    const readyPicture = (url: string) => void pictures.preparePicture(url)
    const { prepareAhead } = usePicturesAhead({
        runtime,
        story: () => props.story,
        catalog,
        scheduler,
        clock,
        readyPicture,
        readyFeet: url => void feet.measure(url),
    })
    /** A grid of picture buttons, with what its list holds at each place. */
    const grid = computed(() => snapshot.value.step.type === 'grid' ? snapshot.value.step : null)
    const { askedField, askedLabel } = useAskedQuestion({
        step: () => snapshot.value.step,
        askedNames: () => props.story.project.askedNames,
        counters: () => props.story.project.counters,
        decisions: () => props.story.project.decisions,
        locale: () => props.story.project.locale,
        messages: () => messages.value.player,
        answers: {
            name: typed => decide(() => runtime.answer(typed)),
            number: units => decide(() => runtime.answerNumber(units)),
            code: typed => decide(() => runtime.answerCode(typed)),
        },
    })
    const walk = useWalk({
        snapshot: () => snapshot.value,
        dungeons: () => dungeonsOf(props.story.project),
        counters: () => props.story.project.counters,
        scheduler,
        lessMotion,
        move: command => {
            const outcome = playback.walk(command)

            // A move is no new stop, which autosaves: the autosave follows the party square by square.
            if (outcome !== null && runtime.snapshot.step.type === 'walk') {
                autosave()
            }
            return outcome
        },
        openMenu: () => playback.openWalkMenu(),
        hear: (outcome, dungeon) => {
            const soundId = walkSound(outcome, dungeon)

            if (soundId !== null) {
                cues.playCues([{ type: 'sound', soundId }])
            }
        },
        pictures: { background: catalog.backgroundUrl, picture: catalog.expressionUrlByName, characterName: catalog.characterName },
        holds: condition => runtime.holds(condition),
        readyPicture,
        // Read once called, as the place is built from the walk.
        placeNews: () => walkPlace.news.value,
        messages: () => storyMessages.value.player,
    })
    const walkPlace = useWalkPlace({
        walking: () => walk.underWay.value,
        isAtWalk: () => walk.walking.value !== null,
        project: () => props.story.project,
        lessMotion,
        messages: () => storyMessages.value.player,
    })
    const placeHeading = usePlaceHeading({
        step: () => snapshot.value.step,
        stagePlace: () => snapshot.value.stage.place,
        walkPlace: () => walkPlace.shown.value?.name ?? null,
        messages: () => storyMessages.value.player,
    })
    const rememberedOption = useRememberedOption({ isOn: () => settings.value.rememberOption })

    /** An option the player picked, by a click, a tap, a key or going into a building: its place is remembered, and the story goes on. */
    function chooseOption(optionId: string) {
        const shownChoice = playback.choice.value

        if (shownChoice !== null) {
            rememberedOption.remember(shownChoice, optionId)
        }
        playback.choose(optionId)
    }

    /** Escape, the right button or a two-finger tap at a choice with an option that backs out: that option, unless the choice is held. */
    function cancelChoice() {
        const cancelling = playback.choice.value?.options.find(option => option.cancel === true)

        if (cancelling !== undefined && !playback.isChoiceHeld.value) {
            chooseOption(cancelling.id)
        }
    }

    const cardTargets = useCardTargets({
        choice: () => playback.choice.value,
        cards: row => {
            const { stage } = snapshot.value

            return (row === 'party' ? stage.party : stage.foes).map(card => cardIdentity(card, catalog.characterName))
        },
        selectedIndex: rememberedOption.selectedIndexOf,
        isHeld: () => playback.isChoiceHeld.value,
        isInColumns: row => row === 'party' && partyPlace(snapshot.value.stage, isViewFramed.value) === 'beside',
        choose: chooseOption,
        focusCard: key => (playback.choice.value?.onCards === 'party' ? parts.partyRow() : parts.foesRow())?.focusCard(key),
        scheduler,
    })

    const valueOf = (valueId: string) => props.story.project.decisions.flatMap(decision => decision.values).find(value => value.id === valueId)
    const street = useStreet({
        choice: () => playback.choice.value,
        isHeld: () => playback.isChoiceHeld.value,
        startIndex: rememberedOption.selectedIndexOf,
        scheduler,
        lessMotion,
        valueName: valueId => valueOf(valueId)?.name ?? '',
        valueWords: valueId => valueShown(valueOf(valueId), props.story.project),
        pictureUrl: catalog.expressionUrlByName,
        choose: chooseOption,
        hearEntering: () => audio.playMade('door', settings.value.soundVolume),
        messages: () => storyMessages.value.player,
    })
    /** A walk's or a street's view shows, framed, while the text and the menu show: the party's cards stand beside it. */
    const isViewFramed = computed(() => (walk.shownScenes.value.length > 0 || street.building.value !== null) && playback.isHudShown.value)
    const dungeonMap = useDungeonMap({
        walking: () => walk.walking.value,
        messages: () => messages.value.player,
        list: items => listText(items, locale.value),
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
        messages, gameLocale, storyMessages, session, panels, isTextHidden, missingChapters, playerProgress, cues, playback, screen, gauges, notice,
        showNotice, saves, grid, askedField, endingsLine, walk, walkPlace, placeHeading, street, rememberedOption, chooseOption,
        cancelChoice, cardTargets, dungeonMap, isViewFramed,
    }
}

export type PlayerGame = ReturnType<typeof usePlayerGame>
