// The Candlewick Undercroft sample on a phone held sideways, a party of four beside the dungeon's view, with the
// interface at 100%, 125% and 150%, then the text alone at 125% and 150%: while walking, on a page read and at a fight's
// choice, the gauges, the corner map, the party's cards,
// the view, the menu's buttons, the movement buttons and the options stand clear of one another, all inside the screen.
import { addSample, createProfile, pause } from './harness.mjs'
import { BACK_TO_ROOM, CANDLEWICK, COCOON_ROUTE, enterUndercroft, startAtStreet, walk } from './candlewickGame.mjs'
import { chooseSizes, clashes, drawnParts, emulatePhone } from './phone.mjs'

export const app = 'datajack'

const PHONES = [[900, 412], [740, 360]]
/** The interface's size and the text's. */
const SIZES = [['100%', '100%'], ['125%', '100%'], ['150%', '100%'], ['100%', '125%'], ['100%', '150%']]

/** On each phone, at each interface and text size, what stands over something else. */
async function clashesAtEverySize(page, name) {
    const found = {}

    for (const phone of PHONES) {
        await emulatePhone(page, 'landscape', phone)

        for (const [interfaceSize, textSize] of SIZES) {
            await chooseSizes(page, interfaceSize, textSize)
            const places = await clashes(page)

            if (places.length > 0) {
                found[`${phone.join(' × ')} at ${interfaceSize}, text ${textSize}`] = places
            }
            await page.screenshot(`${name}-${String(phone[0])}-${interfaceSize.slice(0, -1)}-text-${textSize.slice(0, -1)}`)
        }
    }
    return found
}

export default async function check(page, { url }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, CANDLEWICK)
    const seen = {
        pages: [], picks: [{}, {}, {}], held: true, struck: true, foesInside: true, cocoon: null, corinOptions: null, burning: [],
    }

    await startAtStreet(page, seen)
    await enterUndercroft(page, seen)
    await walk(page, COCOON_ROUTE, seen)
    await emulatePhone(page, 'landscape')
    await page.clickButton('Not now', 'button')
    page.check('while walking, every part but the options shows', await drawnParts(page), ['gauges', 'map', 'cards', 'view', 'menu', 'pad', 'message'])
    page.check('while walking, nothing stands over anything else, at any size', await clashesAtEverySize(page, 'walk'), {})

    for (const key of BACK_TO_ROOM) {
        await page.press(key)
        await pause(700)
    }

    page.check('on the page that starts the fight, the text box shows', (await drawnParts(page)).includes('text'), true)
    page.check('on a page, nothing stands over anything else, at any size', await clashesAtEverySize(page, 'page'), {})

    for (let presses = 0; presses < 12 && !(await page.evaluate(`!!document.querySelector('.viewport .option')`)); presses++) {
        await page.press(' ')
        await pause(500)
    }
    page.check('at the fight\'s choice, the options show under the view', await drawnParts(page), ['gauges', 'cards', 'view', 'menu', 'options'])
    page.check('at the fight\'s choice, nothing stands over anything else, at any size', await clashesAtEverySize(page, 'fight'), {})
}
