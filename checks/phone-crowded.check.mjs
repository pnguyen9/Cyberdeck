// The most a story could crowd a dungeon's view with, on a phone held sideways: four members and gauges of long names,
// two bars on each card, a corner map. At the largest interface and text, while walking, on a page and at a choice, every part still
// stands clear of the others, the columns drawn as small as their measured height asks for; a card or
// a gauge tapped shows large, its words whole.
import { createProjectWithStory, middleOf, pause } from './harness.mjs'
import { chooseSizes, clashes, drawnParts, emulatePhone } from './phone.mjs'

const MEMBERS = {
    Wren: 'Wrenfield of the Outermost Lanterns', Bryn: 'Brynhild Under-the-Weathered-Hill',
    Garran: 'Garran the Twice Retired Sergeant', Corin: 'Corin Lamplighter of the Deep Vaults',
}
const GAUGES = { Candle: 'Candlelight remaining in the lantern', Rope: 'Fathoms of serviceable rope', Food: 'Provisions for the way back up' }

const STORY = [
    ...Object.entries(MEMBERS).map(([name, shown]) => `[character: ${name} as ${shown}]`),
    ...Object.keys(MEMBERS).flatMap(name => [`[counter: ${name} HP = 120]`, `[counter: ${name} MP = 80]`]),
    ...Object.keys(GAUGES).map(name => `[counter: ${name} = 100]`),
    '[decision: Way = On | Back]',
    `[dungeon: Hall, map top right]
# # # # # #
# S . T . #
# # # # # #
[end]
[at T: play Talk]
`,
    `[party: ${Object.keys(MEMBERS).join(', ')}]`,
    ...Object.keys(MEMBERS).flatMap(name => [
        `[gauge: ${name} HP / 120 numbers on ${name} = Constitution]`, `[gauge: ${name} MP / 80 numbers on ${name} = Concentration]`,
    ]),
    ...Object.entries(GAUGES).map(([name, label]) => `[gauge: ${name} / 100 top left numbers = ${label}]`),
    `[walk: Hall from S facing east]
The end.

# Scene: Talk
The hall goes on, longer than anybody drew it, and the lantern is no brighter for it.
[choice: Way]
> Go on, carefully, one hand along the wall = On
> Go back for the rope and the provisions = Back`,
].join('\n').replace('[party:', '# Hall\n[party:')

const SIZES = [['100%', '100%'], ['150%', '100%'], ['100%', '150%'], ['150%', '150%']]

async function clearAtEverySize(page, name) {
    for (const [interfaceSize, textSize] of SIZES) {
        await chooseSizes(page, interfaceSize, textSize)
        page.check(`${name}, interface ${interfaceSize}, text ${textSize}: nothing stands over anything else`, await clashes(page), [])
        await page.screenshot(`${name}-${interfaceSize.slice(0, -1)}-text-${textSize.slice(0, -1)}`)
    }
}

/** A tap in the middle of the first element of a selector. */
async function tap(page, selector) {
    const point = await middleOf(page, selector)

    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: point.x, y: point.y, id: 1 }] })
    await pause(40)
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await pause(500)
}

/** A finger drawn leftwards across the stage, from the middle of the first element of a selector. */
async function swipeLeftFrom(page, selector) {
    const point = await middleOf(page, selector)

    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: point.x, y: point.y, id: 1 }] })

    for (const distance of [40, 80, 120]) {
        await page.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x - distance, y: point.y, id: 1 }] })
        await pause(20)
    }
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await pause(600)
}

/** The close-up open: its title, its bars' labels, and whether each is read whole. Null while none is. */
function closeUp(page) {
    return page.evaluate(`(() => {
    const panel = document.querySelector('.viewport .close-up')
    return panel && {
      title: panel.querySelector('h2').textContent,
      labels: [...panel.querySelectorAll('.label')].map(label => label.textContent),
      isWhole: [...panel.querySelectorAll('.label')].every(label => label.scrollWidth <= label.clientWidth + 1 && label.scrollHeight <= label.clientHeight + 1),
    }
  })()`)
}

/** Blocks too small to read, tapped, are shown large; a tap closes them, the page behind unread still. */
async function tapBlocks(page) {
    const text = () => page.evaluate(`document.querySelector('.viewport .textbox .text').textContent`)
    const before = await text()

    await tap(page, '.viewport .party .card')
    page.check('a card tapped shows large, its name and labels whole', await closeUp(page), {
        title: MEMBERS.Wren, labels: ['Constitution', 'Concentration'], isWhole: true,
    })
    await page.screenshot('close-up-card')
    await tap(page, '.viewport .close-up .bars')
    page.check('a tap closes it', await closeUp(page), null)
    await tap(page, '.viewport .gauges .gauge')
    page.check('a gauge tapped shows large, its label whole', await closeUp(page), { title: GAUGES.Candle, labels: [GAUGES.Candle], isWhole: true })
    await page.screenshot('close-up-gauge')
    await page.press('Escape')
    page.check('Escape closes it, the page still the same', [await closeUp(page), await text()], [null, before])
}

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Crowded hall', STORY)
    page.check(
        'the story imports without problems',
        await page.evaluate(`[...document.querySelectorAll('.import .problems li')].map(item => item.textContent)`),
        [],
    )
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .walk-pad')
    await emulatePhone(page, 'landscape')
    page.check(
        'while walking, every part but the text and the options shows',
        await drawnParts(page),
        ['gauges', 'map', 'cards', 'view', 'menu', 'pad', 'message'],
    )
    await clearAtEverySize(page, 'walk')

    for (let step = 0; step < 2; step++) {
        await page.press('ArrowUp')
        await pause(900)
    }
    page.check('on a page, the text box shows', (await drawnParts(page)).includes('text'), true)
    await clearAtEverySize(page, 'page')
    await tapBlocks(page)
    page.check('back on the page, nothing stands over anything else', await clashes(page), [])

    await swipeLeftFrom(page, '.viewport .party.right .card')
    page.check('a swipe starting on a card moves the story on', [await closeUp(page), (await drawnParts(page)).includes('options')], [null, true])

    for (let presses = 0; presses < 6 && !(await drawnParts(page)).includes('options'); presses++) {
        await page.press(' ')
        await pause(400)
    }
    page.check('at the choice, the options show', (await drawnParts(page)).includes('options'), true)
    await clearAtEverySize(page, 'choice')
}
