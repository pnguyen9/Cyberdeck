// The Candlewick Undercroft sample played in Datajack, along one route the seed `Math.random` pinned to 0.5 makes the
// same each run (the sample's core test plays the same route from it). Candlewick Lane is a street of three buildings:
// the chandlery gives the quest and a candle, the undercroft door leads down. The first floor is walked from the
// stairs, the candle's gauge burning down with each step; its 3 × 3 room holds a wax moth, a fight in which each
// member of the party picks a move from buttons that stay, a gold frame around the one picking, the quickest acting
// first, the struck card shaking. The carved door asks its riddle, answered `candle`, and opens; the stairs lead to
// the second floor, darker as the candle burns, where the Moth Mother waits in her chamber; beaten, she ends the game.
import { addSample, createProfile, isEnded, openGame, pause, shownStep } from './harness.mjs'

export const app = 'datajack'

const NAME = 'The Candlewick Undercroft'

/** The first floor: down the west corridor, through the room and its moth, to the riddle door and the stairs. */
const UNDERCROFT_ROUTE = ['ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp',
    'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']
/** The second floor: along the top corridor, down the east side, into the Moth Mother's chamber. */
const DEEP_ROUTE = ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight',
    'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']

const isOnStreet = page => page.evaluate(`!!document.querySelector('.viewport .street')`)
const isWalking = page => page.evaluate(`!!document.querySelector('.viewport .walk')`)
const isAsked = page => page.evaluate(`!!document.querySelector('.viewport #asked-code')`)
const options = page => page.evaluate(`[...document.querySelectorAll('.viewport .option')].map(option => option.textContent.trim())`)
const sign = page => page.evaluate(`document.querySelector('.viewport .street .walk-scene:first-child .street-sign')?.textContent.trim() ?? null`)

/** Clicks Play, the game started from it taking the seed of `Math.random` pinned to 0.5. */
async function startPinned(page) {
    await page.evaluate(`window.__random = Math.random; Math.random = () => 0.5`)
    await page.clickButton('Play', '.button')
    await pause(300)
    await page.evaluate(`Math.random = window.__random`)
}

/**
 * Plays every stop until `isReached` holds or the game ends, as the core test does: pages read on, a fight's first
 * option picked (each member strikes), the riddle answered `candle`.
 */
async function playOn(page, seen, isReached = isWalking) {
    for (let step = 0; step < 400; step++) {
        if (await isReached(page) || await isEnded(page)) {
            await pause(300)
            return
        }

        if (await isAsked(page)) {
            await page.evaluate(`document.querySelector('.viewport #asked-code').focus()`)
            await page.typeText('candle')
            await pause(150)
            await page.press('Enter')
            await pause(600)
            continue
        }
        const offered = await options(page)

        if (offered.length > 0) {
            if (await page.evaluate(`!!document.querySelector('.viewport .option:not([aria-disabled=true])')`)) {
                if (!seen.fight) {
                    seen.fight = true
                    await pause(800)
                    await page.screenshot('fight')
                }
                await page.evaluate(`document.querySelector('.viewport .option:not([aria-disabled=true])').click()`)
            }
            await pause(250)
            continue
        }
        seen.pages.push(await shownStep(page))
        await page.press(' ')
        await pause(200)
    }
}

/** Presses the arrows of a route one after another, each move's slide over, playing what each step meets. */
async function walk(page, route, seen, shots = {}) {
    for (const [index, key] of route.entries()) {
        await page.press(key)
        await pause(300)
        console.log(key, await page.evaluate(`(() => { const arrow = document.querySelector('.corner-map .party'); return arrow === null ? 'none' : arrow.dataset.square + ' ' + arrow.dataset.facing })()`), await isWalking(page), await shownStep(page))
        await playOn(page, seen)

        if (shots[index] !== undefined) {
            await pause(500)
            await page.screenshot(shots[index])
        }
    }
}

export default async function check(page, { url }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, NAME)
    await openGame(page, NAME)
    await startPinned(page)
    await page.waitFor('.viewport .text')
    await pause(600)
    const seen = { pages: [], fight: false }

    await playOn(page, seen, isOnStreet)
    page.check('Candlewick Lane opens on the chandlery', await sign(page), 'Hesper\'s chandlery')
    await page.screenshot('street')
    await page.press('ArrowUp')
    await pause(800)
    await playOn(page, seen, isOnStreet)
    await page.press('ArrowLeft')
    await pause(400)
    page.check('the lane turns to the undercroft door', await sign(page), 'The undercroft door')
    await page.press('ArrowUp')
    await pause(400)
    await playOn(page, seen)
    await pause(500)
    await page.screenshot('corridor')
    await walk(page, UNDERCROFT_ROUTE, seen, { 4: 'room' })
    await walk(page, DEEP_ROUTE, seen, { 5: 'deep-corridor' })

    for (let press = 0; press < 10 && !await isEnded(page); press++) {
        await page.press(' ')
        await pause(500)
    }
    page.check('the Moth Mother beaten, the game ends', await isEnded(page), true)
    console.log(seen.pages.join('\n'))
    await page.screenshot('ending')
}
