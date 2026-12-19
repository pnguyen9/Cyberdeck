import { computed, onScopeDispose, ref, watch, type ComputedRef } from 'vue'
import type { StoredChoice, WalkCommand } from '@cyberdeck/core'
import type { PlayerPagePort } from '../input/playerPage'
import type { KeyPress } from '../input/usePlayerInput'
import type { Messages } from '../i18n/messages'
import type { ScheduledTask, Scheduler } from '../ports/timers'
import { ARMING_DELAY_MILLISECONDS } from './useChoiceMenu'
import { useSceneMotion, type SceneMotion, type SceneMotionPlayer } from './useSceneMotion'

/** The keys that go into the building, as they press a focused button. */
const ENTERING_KEYS: ReadonlySet<string> = new Set(['Enter', 'NumpadEnter', 'Space'])

/** A building of the street: an option of its choice. */
export interface StreetBuilding {
    /** The option's identifier: the building drawn anew when it changes. */
    key: string
    optionId: string
    /** The option's value, which names the building's picture and is written on the engine's own drawing of it. */
    value: string
    /** The option's text, read on the sign. */
    sign: string
    /** The building's picture, null for the engine's own drawing. */
    pictureUrl: string | null
}

export type StreetMessages = Pick<Messages['player'], 'streetBuilding' | 'streetHelp'>

export interface StreetDependencies {
    /** The choice shown, null at any other stop. */
    choice: () => StoredChoice | null
    /** `, buttons stay`: the street stays in view, but takes no press while the staging after the pick plays. */
    isHeld: () => boolean
    /** The place of the building the street opens on, null for the first: where the player asked for the one picked last. */
    startIndex: (choice: StoredChoice) => number | null
    scheduler: Scheduler
    /** With less motion, each building replaces the last at once. */
    lessMotion: () => boolean
    page: Pick<PlayerPagePort, 'listenToInputs'>
    /** The name of a decision's value. */
    valueName: (valueId: string) => string
    /** The file of a character's picture of that name, null when it has none. */
    pictureUrl: (characterId: string, name: string) => string | null
    choose: (optionId: string) => void
    /** Plays the sound of going in. */
    hearEntering: () => void
    messages: () => StreetMessages
}

export interface Street extends SceneMotionPlayer<StreetBuilding> {
    /** The building faced, while a choice shown as a street waits. Null at any other stop. */
    readonly building: ComputedRef<StreetBuilding | null>
    /** The message box's words: how to walk the street and go in. */
    readonly caption: ComputedRef<string>
    /** The building in words, for screen readers: its sign and its place along the street. */
    readonly description: ComputedRef<string>
}

/**
 * A choice shown as a street, one building at a time: left and right turn to the building beside, the street going
 * round from its last building to its first; forward, Enter or Space go into the building faced, which picks its
 * option. Going in waits a moment after the street appears, as a choice's options do, so that a key meant for the
 * page before never picks; a held key never goes in either. Stepping back only shakes the view.
 */
export function useStreet(dependencies: StreetDependencies): Street {
    const streetChoice = computed(() => {
        const choice = dependencies.choice()

        return choice?.streetCharacterId === undefined || choice.options.length === 0 ? null : { choice, characterId: choice.streetCharacterId }
    })
    const index = ref(0)
    const isArmed = ref(false)
    let armingTimer: ScheduledTask | undefined

    const building = computed((): StreetBuilding | null => {
        const street = streetChoice.value
        const option = street?.choice.options[Math.min(index.value, street.choice.options.length - 1)]

        if (street === null || option === undefined) {
            return null
        }
        const value = dependencies.valueName(option.valueId)

        return { key: option.id, optionId: option.id, value, sign: option.text, pictureUrl: dependencies.pictureUrl(street.characterId, value) }
    })

    // A new street opens on the building asked for, and takes no going in for a moment. A street whose buttons stay,
    // shown again after its staging, keeps the building faced.
    watch(() => streetChoice.value?.choice.id, (choiceId, previousId) => {
        armingTimer?.cancel()
        const street = streetChoice.value

        if (choiceId === previousId || street === null) {
            return
        }
        index.value = dependencies.startIndex(street.choice) ?? 0
        isArmed.value = false
        armingTimer = dependencies.scheduler.start(() => {
            isArmed.value = true
        }, ARMING_DELAY_MILLISECONDS)
    }, { immediate: true, flush: 'sync' })

    function goIn() {
        const faced = building.value

        if (faced !== null && isArmed.value && !dependencies.isHeld()) {
            dependencies.hearEntering()
            dependencies.choose(faced.optionId)
        }
    }

    /** Turns to the building beside, on a street of more than one. */
    function turn(command: 'turnLeft' | 'turnRight'): SceneMotion {
        const count = streetChoice.value?.choice.options.length ?? 0

        if (count <= 1) {
            return 'bump'
        }
        index.value = (index.value + (command === 'turnLeft' ? -1 : 1) + count) % count
        return command
    }

    function act(command: WalkCommand): SceneMotion | null {
        if (dependencies.isHeld()) {
            return null
        }

        switch (command) {
            case 'forward':
                goIn()
                return null
            case 'back':
                return 'bump'
            case 'turnLeft':
            case 'turnRight':
                return turn(command)
        }
    }

    function pressKey(press: KeyPress): boolean {
        if (building.value === null || !ENTERING_KEYS.has(press.code)) {
            return false
        }

        // A key held down repeats: it never goes in. A focused button takes its own press.
        if (press.isRepeat) {
            return true
        }

        if (press.focus === 'button') {
            return false
        }
        goIn()
        return true
    }

    onScopeDispose(dependencies.page.listenToInputs({ pressKey, pressButton: () => false, releaseButton: () => false }))
    onScopeDispose(() => armingTimer?.cancel())

    const moves = useSceneMotion({
        scheduler: dependencies.scheduler,
        lessMotion: dependencies.lessMotion,
        scene: () => building.value,
        act,
    })

    return {
        ...moves,
        building,
        caption: computed(() => building.value === null ? '' : dependencies.messages().streetHelp),
        description: computed(() => {
            const faced = building.value
            const count = streetChoice.value?.choice.options.length ?? 0

            return faced === null ? '' : dependencies.messages().streetBuilding({ sign: faced.sign, place: index.value + 1, count })
        }),
    }
}
