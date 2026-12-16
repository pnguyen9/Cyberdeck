import { onScopeDispose } from 'vue'
import type { KeyPress } from '../input/usePlayerInput'
import type { PlayerPagePort } from '../player/playerPage'

export interface SettingsScreenDependencies {
    page: Pick<PlayerPagePort, 'listenToInputs'>
    close: () => void
}

export interface SettingsScreen {
    /**
     * Escape closes, as in a game. The key is not taken: its default stays, and while the panel waits
     * for a key to give, it takes Escape first.
     */
    pressKey: (press: Pick<KeyPress, 'code'>) => boolean
}

/** The settings' own screen, outside any game: the page's keys listened to until the scope ends. */
export function useSettingsScreen(dependencies: SettingsScreenDependencies): SettingsScreen {
    function pressKey(press: Pick<KeyPress, 'code'>): boolean {
        if (press.code === 'Escape') {
            dependencies.close()
        }
        return false
    }

    onScopeDispose(dependencies.page.listenToInputs({ pressKey, pressButton: () => false, releaseButton: () => false }))
    return { pressKey }
}
