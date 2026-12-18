import { onScopeDispose, readonly, ref, type Ref } from 'vue'
import { actionOf, defaultBindings, rebind, unbind, type Bindings, type InputBinding, type PlayerAction } from '../input/bindings'
import type { KeyboardLayout } from '../input/keyboardLayout'
import type { Messages } from '../i18n/messages'
import type { PlayerPagePort, PressedInput } from '../input/playerPage'

type SettingsText = Messages['settings']

const ESCAPE: PressedInput = { type: 'key', code: 'Escape' }

export interface RebindingDependencies {
    bindings: () => Bindings
    setBindings: (bindings: Bindings) => void
    /** The player's keyboard layout, null where the browser does not tell it. */
    layout: () => KeyboardLayout | null
    text: () => SettingsText
    /** An input's name, as the player's keyboard prints it. */
    describeInput: (input: InputBinding) => string
    page: Pick<PlayerPagePort, 'takeNextInput'>
}

/**
 * The inputs of each action, given, taken away or put back to their defaults, with a sentence telling
 * what changed. Giving one waits for the next key or mouse button pressed, which the page hands over
 * before the player sees it: Escape then cancels rather than closing the settings.
 */
export function useRebinding(dependencies: RebindingDependencies) {
    const { text, describeInput } = dependencies
    /** The action waiting for an input to be given to it. */
    const listeningFor = ref<PlayerAction | null>(null)
    const notice = ref<string | null>(null)
    let stopTaking: (() => void) | null = null

    const actionLabel = (action: PlayerAction) => text().actions[action]

    function stopListening() {
        stopTaking?.()
        stopTaking = null
        listeningFor.value = null
    }

    function listen(action: PlayerAction) {
        stopListening()
        listeningFor.value = action
        notice.value = text().pressInputFor({ action: actionLabel(action), cancelKey: describeInput(ESCAPE) })
        stopTaking = dependencies.page.takeNextInput(input => {
            stopTaking = null
            take(action, input)
        })
    }

    function take(action: PlayerAction, input: PressedInput) {
        listeningFor.value = null

        if (input.type === 'key' && input.code === 'Escape') {
            notice.value = null
            return
        }

        const bindings = dependencies.bindings()
        const previous = actionOf(bindings, input, action)

        dependencies.setBindings(rebind(bindings, action, input))
        notice.value = previous !== null && previous !== action
            ? text().inputMovedFrom({ input: describeInput(input), action: actionLabel(action), previous: actionLabel(previous) })
            : text().inputNowDoes({ input: describeInput(input), action: actionLabel(action) })
    }

    function remove(action: PlayerAction, input: InputBinding) {
        const bindings = unbind(dependencies.bindings(), action, input)

        dependencies.setBindings(bindings)
        notice.value = bindings[action].length === 0 ? text().nothingDoes({ action: actionLabel(action) }) : null
    }

    function resetKeys() {
        dependencies.setBindings(defaultBindings(dependencies.layout()))
        notice.value = text().defaultKeysBack
    }

    onScopeDispose(stopListening)

    return {
        listeningFor: readonly(listeningFor) as Readonly<Ref<PlayerAction | null>>,
        notice: readonly(notice) as Readonly<Ref<string | null>>,
        actionLabel,
        listen,
        remove,
        resetKeys,
    }
}
