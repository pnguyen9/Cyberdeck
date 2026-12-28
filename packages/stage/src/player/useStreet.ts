import { computed, ref, watch, type ComputedRef } from 'vue'
import type { StoredChoice, WalkCommand } from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'
import type { Scheduler } from '../ports/timers'
import { wrappedIndex } from '../shared/wrappedIndex'
import { useArming } from './useArming'
import { useSceneMotion, type SceneMotion, type SceneMotionPlayer } from './useSceneMotion'

/** A building of the street: an option of its choice. */
export interface StreetBuilding {
    /** The option's identifier: the building drawn anew when it changes. */
    key: string
    optionId: string
    /** The option's value, which names the building's picture. */
    value: string
    /** The words the value shows as, in the game's language, written on the engine's own drawing of the building. */
    valueWords: string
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
    /** The values a decision holds: the street opens on the building its own holds, the one entered last. */
    heldValues: (decisionId: string) => readonly string[]
    /** The option of the building entered last on a street since the game was opened, an option backing out apart. */
    enteredLast: (choiceId: string) => string | undefined
    scheduler: Scheduler
    /** With less motion, each building replaces the last at once. */
    lessMotion: () => boolean
    /** The name of a decision's value. */
    valueName: (valueId: string) => string
    /** The words a decision's value shows as, in the game's language (`[decision: … = Door as la porte]`). */
    valueWords: (valueId: string) => string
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
    /** Goes into the building faced, which picks its option: the player's Enter there. */
    goIn: () => void
}

/**
 * A choice shown as a street, one building at a time: left and right turn to the building beside, the street going
 * round from its last building to its first; forward or Enter go into the building faced, which picks its option,
 * and Space, which moves on through the lines before, never does. Going in waits a moment after the street appears,
 * as a choice's options do, so that a key meant for the page before never picks; a held key never goes in either.
 * Stepping back only shakes the view. The street opens on the building its decision holds, so that the player comes out
 * of the one gone into, a save resumed included; after backing out by the `[cancel]` option, on the building entered
 * before; else on its first.
 */
export function useStreet(dependencies: StreetDependencies): Street {
    const streetChoice = computed(() => {
        const choice = dependencies.choice()

        return choice?.streetCharacterId === undefined || choice.options.length === 0 ? null : { choice, characterId: choice.streetCharacterId }
    })
    const index = ref(0)
    const { isArmed, rearm, disarm } = useArming(dependencies.scheduler)

    const building = computed((): StreetBuilding | null => {
        const street = streetChoice.value
        const option = street?.choice.options[Math.min(index.value, street.choice.options.length - 1)]

        if (street === null || option === undefined) {
            return null
        }
        const value = dependencies.valueName(option.valueId)

        return {
            key: option.id,
            optionId: option.id,
            value,
            valueWords: dependencies.valueWords(option.valueId),
            sign: option.text,
            pictureUrl: dependencies.pictureUrl(street.characterId, value),
        }
    })

    /** The place of the building a street opens on. */
    function openingIndex({ id, decisionId, options }: StoredChoice): number {
        const held = dependencies.heldValues(decisionId)
        const buildings = options.filter(option => option.cancel !== true)
        const entered = buildings.find(option => option.id === dependencies.enteredLast(id))
        // A decision of several values holds the latest last.
        const latestValueId = held.findLast(valueId => buildings.some(option => option.valueId === valueId))

        if (latestValueId === undefined) {
            const isBackedOut = options.some(option => held.includes(option.valueId))

            return isBackedOut && entered !== undefined ? options.indexOf(entered) : 0
        }
        const opening = entered?.valueId === latestValueId ? entered : buildings.find(option => option.valueId === latestValueId)

        return opening === undefined ? 0 : options.indexOf(opening)
    }

    // A new street opens on the building entered last, and takes no going in for a moment. A street whose buttons stay,
    // shown again after its staging, keeps the building faced.
    watch(() => streetChoice.value?.choice.id, (choiceId, previousId) => {
        const street = streetChoice.value

        if (choiceId === previousId || street === null) {
            disarm()
            return
        }
        index.value = openingIndex(street.choice)
        rearm()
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
        index.value = wrappedIndex(index.value, command === 'turnLeft' ? -1 : 1, count)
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

    const moves = useSceneMotion({
        scheduler: dependencies.scheduler,
        lessMotion: dependencies.lessMotion,
        scene: () => building.value,
        act,
    })

    return {
        ...moves,
        building,
        goIn,
        caption: computed(() => building.value === null ? '' : dependencies.messages().streetHelp),
        description: computed(() => {
            const faced = building.value
            const count = streetChoice.value?.choice.options.length ?? 0

            return faced === null ? '' : dependencies.messages().streetBuilding({ sign: faced.sign, place: index.value + 1, count })
        }),
    }
}
