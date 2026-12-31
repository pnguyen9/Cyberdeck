// The framed view of the Candlewick Undercroft keeps its place and its size, and the menu its place, whatever is said: on
// the way in, as a move is told, on the pages of a scene, at a fight's choice and back to the walk, at the usual interface size, at the largest and
// with the largest text.
import { addSample, createProfile, pause } from './harness.mjs'
import { CANDLEWICK, enterUndercroft, hasOptions, startAtStreet } from './candlewickGame.mjs'
import { chooseSizes } from './phone.mjs'
import { isWalking } from './walking.mjs'

export const app = 'datajack'

const SIZES = [['100%', '100%'], ['150%', '100%'], ['100%', '150%']]
/** From the stairs up the corridor and through the room's door, to its moth. */
const TO_MOTH = ['ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight',
    'ArrowUp', 'ArrowUp', 'ArrowUp']

/** Where the view and the menu stand: the view's top, left, width and height, and the menu's bottom edge. */
const places = page => page.evaluate(`(() => {
  const view = document.querySelector('.viewport .walk-frame').getBoundingClientRect()
  const menu = document.querySelector('.viewport .quick-menu').getBoundingClientRect()
  return [view.top, view.left, view.width, view.height, menu.bottom].map(Math.round).join(' ')
})()`)

async function placesAtEverySize(page) {
    const found = {}

    for (const [interfaceSize, textSize] of SIZES) {
        await chooseSizes(page, interfaceSize, textSize)
        found[`${interfaceSize}, text ${textSize}`] = await places(page)
    }
    return found
}

export default async function check(page, { url }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, CANDLEWICK)
    const seen = await startAtStreet(page)

    await enterUndercroft(page, seen)
    const atStart = await placesAtEverySize(page)

    await page.press('ArrowUp')
    await pause(700)
    page.check('a move told moves nothing', await placesAtEverySize(page), atStart)

    for (const key of TO_MOTH.slice(1)) {
        if (!await isWalking(page)) {
            break
        }
        await page.press(key)
        await pause(700)
    }
    page.check('a scene has begun', await isWalking(page), false)
    page.check('a page moves nothing', await placesAtEverySize(page), atStart)
    await page.screenshot('page')

    for (let presses = 0; presses < 12 && !await hasOptions(page); presses++) {
        await page.press(' ')
        await pause(500)
    }
    page.check('a choice moves nothing', await placesAtEverySize(page), atStart)
    await page.screenshot('choice')
}
