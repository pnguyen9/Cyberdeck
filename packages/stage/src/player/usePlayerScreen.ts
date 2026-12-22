import { computed, type ComputedRef } from 'vue'
import {
    countedEndingCount,
    nameOf,
    normalizeName,
    RESERVED_STYLE_NAMES,
    styleClassName,
    type PlayableStory,
    type BacklogEntry,
    type StageCatalog,
    type StoredPage,
    type StoryRuntime,
} from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'
import type { Playback } from '../playback/usePlayback'
import type { StyledPart } from '../shared/textRuns'
import type { BacklogLine } from './useBacklogPanel'
import { walkLogText } from './walkLog'

/** The player's messages the screen words a lock in. */
export type ScreenMessages = Pick<Messages['player'], 'gameModeLocked' | 'storyLocked' | 'storyLockedUntilEnding'>
/** The player's messages of the lines the screen writes among the story's: a page spoken by a character, a code entered or a walk in the log. */
export type StoryLineMessages = Pick<Messages['player'], 'spokenLine' | 'codeEnteredRight' | 'codeEnteredWrong' | 'walkEntered' | 'walkMark' | 'walkLeft'>
/** The words of the game's end, in the game's language. */
export type EndMessages = Pick<Messages['story'], 'theEnd' | 'toBeContinued'>

export interface PlayerScreenDependencies {
    story: () => PlayableStory
    catalog: Pick<StageCatalog, 'characterName' | 'characterWrittenName' | 'nameColor' | 'frameUrl'>
    runtime: Pick<StoryRuntime, 'withValues' | 'backlog'>
    playback: Pick<Playback, 'snapshot' | 'screenful' | 'page' | 'errorMessage' | 'lock'>
    isVideoPlaying: () => boolean
    /** The name of what is asked: a name, a number or a code. Null when nothing is asked. */
    askedLabel: () => string | null
    /** During a walk, the view in words. */
    walkDescription: () => string
    /** Along a choice shown as a street, the building faced in words. */
    streetDescription: () => string
    /** At the stop where the place heading the text box changed, its name for screen readers; else empty. */
    placeNews: () => string
    isMissingChapters: () => boolean
    /** The endings this profile has reached over every playthrough. */
    endingIdsReached: () => readonly string[]
    screenMessages: () => ScreenMessages
    /** In the game's language, as the story's own lines around them. */
    storyLines: () => StoryLineMessages
    endMessages: () => EndMessages
}

/** A page of full-screen text, with its speaker's plate. */
export interface FullScreenPage {
    id: string
    speaker: string | null
    speakerClasses: string[]
    speakerColor: string | null
    text: string
    styles: StyledPart[]
}

/** The looks of a speaker's name plate: its classes and the colour of their name. */
export interface PlateLooks {
    classes: string[]
    color: string | null
}

export interface PlayerScreen {
    /**
     * The reason the player is told why they cannot go back, save or load. Null while nothing is
     * locked.
     */
    readonly lockedNote: ComputedRef<string | null>
    /** What screen readers announce. */
    readonly announcement: ComputedRef<string>
    /** The name of the ending reached. Null at an end without an ending, and before the end. */
    readonly endingName: ComputedRef<string | null>
    /** What an end without an ending says. */
    readonly endWords: ComputedRef<string>
    /** The endings this profile has reached, out of those the game counts for the player. */
    readonly endingsReached: ComputedRef<{ reached: number; counted: number }>
    /**
     * While a code is asked, the page read just before it, kept in the text box so that what the page asks (a riddle, a
     * door's clue) stays in view while the player types. At a choice picked on cards, the page that asks it, when no
     * option was picked since but ones backing out (`[cancel]`): whose gear to change. Null otherwise, and in
     * full-screen text, whose pages stay shown.
     */
    readonly keptPage: ComputedRef<StoredPage | null>
    /**
     * At a choice picked on cards, the option picked just before it, options backing out passed over: the move the
     * card picked is for, such as a fight's « Wren strikes ». Null when a page came after it, and at any other stop.
     */
    readonly cardMove: ComputedRef<string | null>
    /** The name of the speaker of the page in the text box, which may be one the player gave. Null for narration. */
    readonly speakerName: ComputedRef<string | null>
    /** Where the speaker stands, for the name plate to sit above. Null when the speaker is not on stage. */
    readonly speakerX: ComputedRef<number | null>
    /** The styled parts of the page in the text box. */
    readonly pageStyles: ComputedRef<StyledPart[]>
    /** In full-screen text, the pages of the screen, up to the one shown. Null in a text box. */
    readonly fullScreenPages: ComputedRef<FullScreenPage[] | null>
    /** The text box as the game draws it: its style `text box` and the class `.text-box`. */
    readonly boxClasses: ComputedRef<string[]>
    readonly boxFrame: ComputedRef<string | null>
    readonly plateFrame: ComputedRef<string | null>
    /** The name plate of the speaker of the page in the text box. */
    readonly pagePlate: ComputedRef<PlateLooks>
    /** The looks of a chapter's title card: its style `chapter title` and its class in the game's CSS. */
    readonly chapterTitleClasses: ComputedRef<string[]>
    /** The looks of an ending's name: its style `ending` and its class in the game's CSS. */
    readonly endingClasses: ComputedRef<string[]>
    /** The lines of the log: the pages, the options picked and the codes entered before the stop shown. */
    logLines: () => BacklogLine[]
}

/** What the player's screen shows and announces of where the story stands, in the game's looks. */
export function usePlayerScreen(dependencies: PlayerScreenDependencies): PlayerScreen {
    const { story, catalog, runtime, playback } = dependencies
    const { snapshot, page } = playback

    /** A character's name, which may be one the player gave: `{Hero}`. */
    const characterName = (characterId: string) => runtime.withValues(catalog.characterName(characterId))
    const stylesById = computed(() => new Map(story().project.styles.map(style => [style.id, style])))

    /** The styled parts of a page, with the properties of their styles. */
    function stylesOf(shownPage: StoredPage): StyledPart[] {
        return (shownPage.styles ?? []).map(span => {
            const style = stylesById.value.get(span.styleId)

            return {
                start: span.start,
                end: span.end,
                properties: style?.properties ?? [],
                ...(style === undefined ? {} : { authorClass: `author-${styleClassName(style.name)}` }),
            }
        })
    }

    /** The looks of a reserved style, `chapter title` or `ending`: its properties, and its class in the game's CSS. */
    function reservedStyleClasses(styleName: string): string[] {
        const style = story().project.styles.find(candidate => normalizeName(candidate.name) === normalizeName(styleName))

        return [...(style?.properties ?? []).map(property => `style-${property}`), `author-${styleClassName(styleName)}`]
    }

    const plateClasses = computed(() => reservedStyleClasses(RESERVED_STYLE_NAMES.namePlate))

    /**
     * A speaker's plate: the style `name plate` and the class `.name-plate`, then the character's own
     * style or class, `.marie`, and the colour given to their name.
     */
    function plateLooksOf(characterId: string | null): PlateLooks {
        return characterId === null
            ? { classes: [], color: null }
            : {
                classes: [...plateClasses.value, ...reservedStyleClasses(catalog.characterWrittenName(characterId))],
                color: catalog.nameColor(characterId),
            }
    }

    /**
     * A part played as a game, `[game mode]`, or forward only, `[no going back]`, locks going back,
     * saving and loading. A lock `until an ending` lifts once the player has reached an ending of the
     * game.
     */
    const lockedNote = computed((): string | null => {
        const lock = playback.lock.value

        return lock === null ? null
            : lock === 'gameMode' ? dependencies.screenMessages().gameModeLocked
                : snapshot.value.stage.noGoingBack === 'untilEnding' ? dependencies.screenMessages().storyLockedUntilEnding
                    : dependencies.screenMessages().storyLocked
    })

    /**
     * What the stop shown asks about: the backlog's last entry before a code; before a choice on cards, the last but
     * options backing out and cards picked, so that a card picked earlier is never taken for the move.
     */
    const askedAbout = computed((): BacklogEntry | undefined => {
        const { step, stage } = snapshot.value

        if (stage.textMode === 'full') {
            return undefined
        }

        if (step.type === 'askCode') {
            return runtime.backlog().at(-1)
        }
        return step.type === 'choice' && step.choice.onCards !== undefined
            ? runtime.backlog().findLast(entry => entry.type !== 'choice' || (!entry.isCancel && entry.choice.onCards === undefined))
            : undefined
    })
    const keptPage = computed(() => askedAbout.value?.type === 'page' ? askedAbout.value.page : null)
    /** The page the text box shows: the one reached, or the one a code asked or a choice on cards keeps in view. */
    const boxPage = computed(() => page.value ?? keptPage.value)
    const speakerName = computed(() => boxPage.value?.speakerId == null ? null : characterName(boxPage.value.speakerId))

    /**
     * Usually that is the end. In a game missing chapters, it says the story goes on, in the words the
     * story last gave with `[to be continued: …]` or else in the default words.
     */
    const endWords = computed(() => dependencies.isMissingChapters()
        ? snapshot.value.stage.continuedText ?? dependencies.endMessages().toBeContinued
        : dependencies.endMessages().theEnd)
    const endingName = computed(() => {
        const step = snapshot.value.step

        return step.type === 'end' && step.endingId !== null
            ? (story().project.endings.find(ending => ending.id === step.endingId)?.name ?? null)
            : null
    })

    /**
     * Nothing is announced while a video plays. Otherwise:
     * - each page whole as it appears, not letter by letter as it is typed, after the place heading the text box when it changed;
     * - the options of a choice;
     * - the name of what is asked;
     * - during a walk, the view in words, after each move; along a street, the building faced;
     * - the end.
     * A grid announces nothing here: its tiles carry their own labels.
     */
    const announcement = computed((): string => {
        const step = snapshot.value.step

        if (dependencies.isVideoPlaying()) {
            return ''
        }

        switch (step.type) {
            case 'page': {
                const line = speakerName.value === null
                    ? step.page.text
                    : dependencies.storyLines().spokenLine({ speaker: speakerName.value, text: step.page.text })

                return [dependencies.placeNews(), line].filter(part => part !== '').join(' ')
            }
            case 'choice':
                return step.choice.streetCharacterId === undefined
                    ? step.choice.options.map(option => option.text).join(' / ')
                    : dependencies.streetDescription()
            case 'ask':
            case 'askNumber':
            case 'askCode':
                return dependencies.askedLabel() ?? ''
            case 'grid':
                return ''
            case 'walk':
                return dependencies.walkDescription()
            case 'end':
                return playback.errorMessage.value ?? endingName.value ?? endWords.value
        }
    })

    const endingsReached = computed(() => {
        const { endings } = story().project
        const reachedIds = dependencies.endingIdsReached()

        return {
            reached: endings.filter(ending => reachedIds.includes(ending.id)).length,
            counted: countedEndingCount(endings, story().uncountedEndingIds, reachedIds),
        }
    })

    return {
        lockedNote,
        announcement,
        endingName,
        endWords,
        endingsReached,
        keptPage,
        cardMove: computed(() => snapshot.value.step.type === 'choice' && askedAbout.value?.type === 'choice' ? askedAbout.value.optionText : null),
        speakerName,
        speakerX: computed(() => snapshot.value.stage.characters.find(onStage => onStage.characterId === boxPage.value?.speakerId)?.x ?? null),
        pageStyles: computed(() => boxPage.value === null ? [] : stylesOf(boxPage.value)),
        fullScreenPages: computed(() => snapshot.value.stage.textMode !== 'full'
            ? null
            : playback.screenful.value.map(shownPage => {
                const plate = plateLooksOf(shownPage.speakerId)

                return {
                    id: shownPage.id,
                    speaker: shownPage.speakerId === null ? null : characterName(shownPage.speakerId),
                    speakerClasses: plate.classes,
                    speakerColor: plate.color,
                    text: shownPage.text,
                    styles: stylesOf(shownPage),
                }
            })),
        boxClasses: computed(() => reservedStyleClasses(RESERVED_STYLE_NAMES.textBox)),
        boxFrame: computed(() => catalog.frameUrl('textBox')),
        plateFrame: computed(() => catalog.frameUrl('namePlate')),
        pagePlate: computed(() => plateLooksOf(boxPage.value?.speakerId ?? null)),
        chapterTitleClasses: computed(() => reservedStyleClasses(RESERVED_STYLE_NAMES.chapterTitle)),
        endingClasses: computed(() => reservedStyleClasses(RESERVED_STYLE_NAMES.ending)),
        logLines: () => runtime.backlog().map(entry => {
            switch (entry.type) {
                case 'page':
                    return {
                        stopIndex: entry.stopIndex,
                        speaker: entry.page.speakerId === null ? null : characterName(entry.page.speakerId),
                        text: entry.page.text,
                        styles: stylesOf(entry.page),
                        isChoice: false,
                    }
                case 'choice':
                    return { stopIndex: entry.stopIndex, speaker: null, text: entry.optionText, styles: [], isChoice: true }
                case 'code': {
                    const name = entry.ask.shownAs ?? nameOf(story().project.decisions, entry.ask.decisionId)
                    const messages = dependencies.storyLines()
                    const text = entry.isRight ? messages.codeEnteredRight({ name }) : messages.codeEnteredWrong({ name })

                    return { stopIndex: entry.stopIndex, speaker: null, text, styles: [], isChoice: true }
                }
                case 'walk': {
                    const text = walkLogText(entry, story().project, dependencies.storyLines())

                    return { stopIndex: entry.stopIndex, speaker: null, text, styles: [], isChoice: true }
                }
            }
        }),
    }
}
