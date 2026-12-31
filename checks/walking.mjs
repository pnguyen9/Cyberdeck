// The steps the checks of dungeon walks share: waiting for the walk, placing the party from the preview's State
// panel, and starting a game whose draws are the same each run.
import { pause } from './harness.mjs'

/** What the dungeon's view shown draws on its canvases, the farthest first: `backdrop`, `piece front 1`, `sketch left 0 at 0.8`, `standing 1 0`, `dark`. */
export const viewLayers = page => page.evaluate(`[...document.querySelectorAll('.viewport .walk-scene:first-child .view-sheet')]
  .flatMap(sheet => sheet.dataset.layers.split(', '))`)
/** What the walk's message box says, null while it is not shown. */
export const walkCaption = page => page.evaluate(`document.querySelector('.viewport .walk-caption')?.textContent.trim() ?? null`)
export const viewHeight = page => page.evaluate(`Math.round(document.querySelector('.viewport .walk-frame')?.getBoundingClientRect().height ?? 0)`)
/** Whether the walk waits for a move: its buttons show, which a scene played from the walk puts away. */
export const isWalking = page => page.evaluate(`!!document.querySelector('.viewport .walk .walk-pad')`)

/** Presses Space through the pages until the walk shows, and Enter on a street, going into the building faced. */
export async function untilWalking(page) {
    for (let press = 0; press < 10 && !await isWalking(page); press++) {
        await page.press(await page.evaluate(`!!document.querySelector('.viewport .street')`) ? 'Enter' : ' ')
        await pause(400)
    }
}

/**
 * Moves the party from the preview's State panel to a square, facing a way. With `openPanel`, opens the panel from its
 * quick button first and closes it after.
 */
export async function placeParty(page, square, facing, { openPanel = false } = {}) {
    if (openPanel) {
        await page.evaluate(`[...document.querySelectorAll('.viewport .quick-button')].find(button => button.textContent.trim().startsWith('State')).click()`)
        await page.waitFor('.state-panel .party-square')
    }
    await page.evaluate(`(() => {
  const square = document.querySelector('.state-panel .party-square')
  square.value = ${JSON.stringify(square)}
  square.dispatchEvent(new Event('change'))
  const facing = document.querySelector('.state-panel .party-facing')
  facing.value = ${JSON.stringify(facing)}
  facing.dispatchEvent(new Event('change'))
})()`)
    await pause(400)

    if (openPanel) {
        await page.evaluate(`document.querySelector('.state-panel .close').click()`)
        await pause(300)
    }
}

/**
 * Runs an action that starts a game with `Math.random` pinned to `seed`, so that the game's draws, all following from
 * the seed it takes when it starts, are the same each run; the page's own `Math.random` comes back once the seed is
 * drawn, however long a busy computer takes to start the game.
 */
export async function withPinnedRandom(page, action, seed = 0.5) {
    await page.evaluate(`window.__random = Math.random
window.__isSeedDrawn = false
Math.random = () => {
  window.__isSeedDrawn = true
  return ${seed}
}`)

    try {
        await action()

        if (!await page.waitUntil('window.__isSeedDrawn')) {
            throw new Error('The game started without drawing its seed')
        }
    } finally {
        await page.evaluate(`Math.random = window.__random`)
    }
}
